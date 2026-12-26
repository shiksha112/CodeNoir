import { createHash } from "node:crypto";
import {
  clock,
  getDailyKey,
  dailyZone,
  shift,
  midnight,
} from "../utils/calendar.js";
import DailyCase from "../models/DailyCase.js";
import Case from "../models/Case.js";
import Attempt from "../models/Attempt.js";
import { ranks } from "./rankService.js";
import ApiError from "../utils/ApiError.js";
function rule(key) {
  const day = new Date(key).getUTCDay();
  const target = [null, 0, 0, 1, 1, 2, 3][day];
  const topics = [null, null, null, null, null, ["Tree"], ["Graph", "DP"]][day];
  return {
    target,
    label: [ranks[target], topics?.join("/")].filter(Boolean).join(" "),
    matches: (f) =>
      target === null ||
      (f.difficulty === ranks[target] && (!topics || topics.includes(f.topic))),
  };
}

export function choose(key, cases, recent = [], { strict = false } = {}) {
  cases = cases.filter((c) => !c.isTutorial && c.isPublished !== false);
  const { target, matches } = rule(key);
  const distance = (c) =>
    target === null ? 0 : Math.abs(ranks.indexOf(c.difficulty) - target);
  const fresh = cases.filter((c) => !recent.includes(c.caseId));
  // Recent IDs are ordered oldest first. Relax one day at a time for small pools.
  let pool = fresh.filter(matches);
  if (!pool.length) {
    if (strict) return null;
    // Only a brand-new date can use the legacy availability fallback.
    pool = fresh;
  }
  for (let i = 1; !pool.length && i <= recent.length; i++) {
    pool = cases.filter((c) => !recent.slice(i).includes(c.caseId));
  }
  if (!pool.length) throw new ApiError(404, "No published cases");
  const best = Math.min(...pool.map(distance));
  const choices = pool
    .filter((c) => distance(c) === best)
    .sort((a, b) => String(a.caseId).localeCompare(String(b.caseId)));
  return choices[
    createHash("sha256").update(key).digest().readUInt32BE() % choices.length
  ].caseId;
}

const eligible = { isPublished: true, isTutorial: { $ne: true } };
const fields = "caseId title difficulty topic tagline xpReward -_id";

function neighbors(calendar, key) {
  const ids = (offsets) =>
    offsets.map((d) => calendar.get(shift(key, d))?.caseId).filter(Boolean);
  return { recent: ids([-3, -2, -1]), upcoming: ids([1, 2, 3]) };
}

async function save(key, caseId, prior) {
  if (prior) {
    // Daily attempts can only start once the date opens. Guard the rollover
    // on the database clock too, even if the process paused after this read.
    if (key <= getDailyKey() || (await Attempt.exists({ dailyDateKey: key })))
      throw Error("Protected daily puzzle: " + key);
    return (
      (await DailyCase.findOneAndUpdate(
        {
          _id: prior._id,
          dateKey: key,
          caseId: prior.caseId,
          $expr: { $lt: ["$$NOW", midnight(key, dailyZone)] },
        },
        { $set: { caseId } },
        { returnDocument: "after" },
      ).lean()) ?? (await DailyCase.findOne({ dateKey: key }).lean())
    );
  }
  try {
    return await DailyCase.findOneAndUpdate(
      { dateKey: key },
      { $setOnInsert: { caseId, createdAt: clock.now() } },
      { upsert: true, returnDocument: "after" },
    ).lean();
  } catch (error) {
    if (error.code !== 11000) throw error;
    return DailyCase.findOne({ dateKey: key }).lean();
  }
}

export async function revalidate({ apply = false, now = clock.now() } = {}) {
  const start = getDailyKey(now);
  const [files, rows, attempts] = await Promise.all([
    Case.find(eligible, fields).lean(),
    DailyCase.find({ dateKey: { $gte: shift(start, -2) } })
      .sort({ dateKey: 1 })
      .lean(),
    Attempt.distinct("dailyDateKey", { dailyDateKey: { $gt: start } }),
  ]);
  const locked = new Set(attempts);
  const pool = new Map(files.map((f) => [f.caseId, f]));
  const calendar = new Map(rows.map((r) => [r.dateKey, { ...r }]));
  const future = rows.filter(
    (r) => r.dateKey > start && !locked.has(r.dateKey),
  );
  const changes = new Map();
  const blocked = new Map();
  // Reserve even unresolved later dates. A later repair can release a case
  // for an earlier date. Each successful pass fixes at least one more row.
  let progressed;
  do {
    progressed = false;
    blocked.clear();
    for (const { dateKey: key, caseId: oldCase } of future) {
      if (changes.has(key)) continue;
      const file = pool.get(oldCase);
      const { recent, upcoming } = neighbors(calendar, key);
      const expected = rule(key);
      let reason;
      if (!file) reason = "Missing, unpublished or tutorial case";
      else if (!expected.matches(file))
        reason =
          "Expected " +
          expected.label +
          ", found " +
          file.difficulty +
          " " +
          file.topic;
      else if (recent.includes(oldCase)) reason = "Repeat within three days";
      else continue;
      const newCase = choose(key, files, [...recent, ...upcoming], {
        strict: true,
      });
      const entry = { dateKey: key, oldCase, newCase, reason };
      if (!newCase) {
        blocked.set(key, entry);
        continue;
      }
      calendar.get(key).caseId = newCase;
      changes.set(key, entry);
      progressed = true;
    }
  } while (progressed && blocked.size);
  for (const { dateKey, oldCase, reason } of blocked.values())
    console.warn(
      dateKey,
      reason,
      "No eligible replacement within the three-day rule. Keeping",
      oldCase,
    );
  if (apply) {
    // Commit in dependency order so an interrupted pass cannot introduce a repeat.
    for (const { dateKey, oldCase, newCase } of changes.values()) {
      const prior = calendar.get(dateKey);
      const saved = await save(dateKey, newCase, { ...prior, caseId: oldCase });
      if (saved?.caseId !== newCase)
        throw Error("Schedule changed. Preview again: " + dateKey);
    }
  }
  return [...changes.values(), ...blocked.values()].sort((a, b) =>
    a.dateKey.localeCompare(b.dateKey),
  );
}

// The CLI and the scheduler follow the same calendar. Preview never persists forecasts.
export async function schedule({
  now = clock.now(),
  days = 8,
  persist = false,
  override,
} = {}) {
  const start = getDailyKey(now);
  if (!Number.isInteger(days) || days < 1 || days > 366)
    throw Error("Use 1 to 366 days");
  if (
    override &&
    (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(override.dateKey) ||
      !Number.isFinite(Date.parse(override.dateKey)) ||
      shift(override.dateKey, 0) !== override.dateKey ||
      override.dateKey <= start ||
      override.dateKey >= shift(start, days))
  )
    throw Error("Choose a future IST date within the preview window");
  if (persist || override) await DailyCase.init();
  const [files, rows] = await Promise.all([
    Case.find(eligible, fields).lean(),
    DailyCase.find({
      dateKey: { $gte: shift(start, -3), $lte: shift(start, days + 2) },
    }).lean(),
  ]);
  const pool = new Map(files.map((f) => [f.caseId, f]));
  if (!pool.size)
    throw new ApiError(503, "Publish a non-tutorial case to enable the daily");
  const calendar = new Map(rows.map((r) => [r.dateKey, r]));
  const result = [];
  for (let i = 0; i < days; i++) {
    const key = shift(start, i);
    const prior = calendar.get(key);
    let row = prior;
    const forced = override?.dateKey === key;
    if (forced || !prior) {
      const { recent, upcoming } = neighbors(calendar, key);
      const available = files.filter(
        (f) => !upcoming.includes(f.caseId) && !recent.includes(f.caseId),
      );
      if (forced && !available.some((f) => f.caseId === override.caseId))
        throw Error(
          "Override must be published, non-tutorial and outside the three-day repeat window",
        );
      const id = forced
        ? override.caseId
        : choose(key, available.length ? available : files, recent);
      if (
        !forced &&
        persist &&
        (!available.length || !rule(key).matches(pool.get(id)))
      )
        console.warn(
          key,
          "No exact fresh match for new daily. Using availability fallback",
          id,
        );
      row =
        persist || forced
          ? await save(key, id, prior)
          : { dateKey: key, caseId: id };
      if (forced && row?.caseId !== id)
        throw Error("Schedule changed concurrently. Preview again.");
      calendar.set(key, row);
    }
    result.push({ ...row, case: pool.get(row.caseId) });
  }
  return result;
}

export async function daily(now = clock.now()) {
  const key = getDailyKey(now);
  const current = await DailyCase.findOne({ dateKey: key }).lean();
  if (current) {
    const file = await Case.findOne(
      { ...eligible, caseId: current.caseId },
      fields,
    ).lean();
    if (file) return { ...current, case: file };
    throw new ApiError(503, "Today's daily case is unavailable");
  }
  const [row] = await schedule({ now, days: 1, persist: true });
  if (!row.case) throw new ApiError(503, "Today's daily case is unavailable");
  return row;
}
export async function standing(a) {
  const filter = { dailyDateKey: a.dailyDateKey, countsForLeaderboard: true };
  // Count visible competitors and include a private detective only in their own receipt.
  const [result] = await Attempt.aggregate([
    { $match: filter },
    {
      $lookup: {
        from: "users",
        localField: "userId",
        foreignField: "_id",
        pipeline: [{ $project: { leaderboardVisible: 1 } }],
        as: "owner",
      },
    },
    {
      $match: {
        $or: [
          { userId: a.userId },
          { "owner.leaderboardVisible": { $ne: false } },
        ],
      },
    },
    {
      $facet: {
        total: [{ $count: "n" }],
        ahead: [
          {
            $match: {
              $or: [
                { score: { $gt: a.score } },
                { score: a.score, timeTaken: { $lt: a.timeTaken } },
                {
                  score: a.score,
                  timeTaken: a.timeTaken,
                  completedAt: { $lt: a.completedAt },
                },
                {
                  score: a.score,
                  timeTaken: a.timeTaken,
                  completedAt: a.completedAt,
                  userId: { $lt: a.userId },
                },
              ],
            },
          },
          { $count: "n" },
        ],
      },
    },
  ]);
  return {
    total: result.total[0]?.n || 0,
    position: (result.ahead[0]?.n || 0) + 1,
  };
}
export async function today(userId, now = clock.now()) {
  const { dateKey: key, case: file } = await daily(now);
  const a = await Attempt.findOne({
    userId,
    dailyDateKey: key,
    status: { $ne: "abandoned" },
  })
    .sort({ countsForLeaderboard: -1, _id: -1 })
    .lean();
  const playersSolved = await Attempt.countDocuments({
    dailyDateKey: key,
    countsForLeaderboard: true,
  });
  const position = a?.countsForLeaderboard
    ? (await standing(a)).position
    : null;
  return {
    dateKey: key,
    serverTime: now,
    resetsAt: midnight(shift(key, 1), dailyZone),
    case: file,
    status: a?.status || "new",
    playersSolved,
    ...(a?.completedAt
      ? {
          myResult: {
            score: a.score,
            stars: a.stars,
            timeTaken: a.timeTaken,
            rank: position,
          },
        }
      : {}),
  };
}
