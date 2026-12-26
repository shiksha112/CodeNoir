import { blank, saveBoard } from "./boardService.js";
import { clock, getDailyKey } from "../utils/calendar.js";
import { standing } from "./dailyService.js";
async function finished(c, a) {
  const saved = await settle(c, a);
  const payload = verdict(c, saved);
  if (saved.countsForLeaderboard) payload.dailyResult = await standing(saved);
  return payload;
}
import User from "../models/User.js";
import Attempt from "../models/Attempt.js";
import ApiError from "../utils/ApiError.js";
import { state, inspect, answer, accuse, conflict } from "./gameRules.js";
import { view, playable, verdict, meta, reenactment } from "./caseSanitizer.js";
import { settle } from "./settlement.js";

export async function run(
  c,
  userId,
  action,
  clueId,
  body,
  mode = "story",
  now = clock.now(),
) {
  if (c.isTutorial && mode === "daily")
    throw new ApiError(403, "Training is story only");
  const key = { userId, caseId: c.caseId, mode };
  const clue = c.clues.find((k) => k.id === clueId);
  if (clueId && !clue) throw new ApiError(404, "Unknown clue");
  await Attempt.init();
  if (action === "replay") {
    if (
      !(await Attempt.exists({
        userId,
        caseId: c.caseId,
        status: { $in: ["solved", "failed"] },
      }))
    )
      throw new ApiError(403, "The case file is sealed. Solve the case first.");
    return reenactment(c);
  }
  let a = await Attempt.findOne(key).sort({ _id: -1 }).lean();
  if (action === "verdict") {
    if (a?.status === "abandoned") throw conflict("No finished attempt");
    if (!a || a.status === "in_progress") throw conflict("No finished attempt");
    return finished(c, a);
  }
  if (action === "start") {
    if (a && ["solved", "failed"].includes(a.status)) await settle(c, a);
    await Attempt.updateOne(
      {
        ...key,
        status: "in_progress",
        $or: [
          { caseVersion: { $exists: false } },
          { caseVersion: { $lt: c.contentVersion } },
          ...(mode === "daily"
            ? [{ dailyDateKey: { $ne: getDailyKey(now) } }]
            : []),
        ],
      },
      {
        $set: { status: "abandoned", completedAt: now },
        $inc: { __v: 1 },
      },
    );
    const active = { ...key, status: "in_progress" };
    try {
      a = await Attempt.findOneAndUpdate(
        active,
        {
          $setOnInsert: {
            isTutorial: !!c.isTutorial,
            caseVersion: c.contentVersion,
            startedAt: now,
            ...(mode === "daily" ? { dailyDateKey: getDailyKey(now) } : {}),
            apRemaining: c.actionPoints,
          },
        },
        { upsert: true, returnDocument: "after" },
      ).lean();
    } catch (e) {
      if (e.code !== 11000) throw e;
      a = await Attempt.findOne(active).lean();
    }
  }
  if (!a || a.status !== "in_progress")
    throw new ApiError(
      action === "attempt" ? 404 : 409,
      "No active investigation",
    );
  if (a.caseVersion !== c.contentVersion)
    throw conflict("Case updated. Reopen the investigation.");
  if (["attempt", "start"].includes(action)) return view(c, a);
  if (action === "board") return { board: a.board ?? blank() };
  if (action === "saveBoard") return saveBoard(c, a, body);
  const sealed = c.clues.filter((k) => state(c, a, k.id) === "sealed");
  let result;
  if (action === "inspect") {
    inspect(c, a, clue);
    result = playable(c, clue, a._id);
  } else if (action === "hint") {
    if (!a.inspectedClues.includes(clueId))
      throw conflict("Inspect this clue first");
    if (!a.hintsUsed.includes(clueId)) a.hintsUsed.push(clueId);
    result = { hint: clue.hint, hintsUsed: a.hintsUsed };
  } else if (action === "answer") {
    const correct = answer(c, a, clue, body);
    a.typeStats ??= {};
    a.typeStats[clue.type] ??= { correct: 0, wrong: 0 };
    a.typeStats[clue.type][correct ? "correct" : "wrong"]++;
    result = {
      correct,
      wrongClueAnswers: a.wrongClueAnswers,
      newlyUnlocked: sealed
        .filter((k) => state(c, a, k.id) === "available")
        .map(meta),
      ...(correct ? { reveal: clue.reveal } : {}),
    };
  } else if (action === "accuse") {
    accuse(c, a, body.suspectId, now);
    if (mode === "daily" && a.status === "solved")
      a.guestPlay = !!(await User.exists({ _id: userId, isGuest: true }));
    if (
      mode === "daily" &&
      !a.guestPlay &&
      a.status === "solved" &&
      getDailyKey(now) === a.dailyDateKey
    ) {
      a.countsForLeaderboard = !(await Attempt.exists({
        userId,
        dailyDateKey: a.dailyDateKey,
        countsForLeaderboard: true,
      }));
    }
    result = { correct: false, accusationsLeft: 3 - a.wrongAccusations };
  }
  // Reject stale writes. Concurrent idempotent reads may share the winning write.
  const { _id, __v, ...fields } = a;
  const save = () =>
    Attempt.findOneAndUpdate(
      { _id, __v, status: "in_progress" },
      { $set: fields, $inc: { __v: 1 } },
      { returnDocument: "after" },
    ).lean();
  let saved;
  try {
    saved = await save();
  } catch (e) {
    if (e.code !== 11000 || !fields.countsForLeaderboard) throw e;
    fields.countsForLeaderboard = false;
    saved = await save();
  }
  if (!saved) {
    const current = await Attempt.findOne({
      _id,
      status: "in_progress",
    }).lean();
    if (action === "inspect" && current?.inspectedClues.includes(clueId))
      return result;
    if (action === "hint" && current?.hintsUsed.includes(clueId))
      return { ...result, hintsUsed: current.hintsUsed };
    throw conflict("Investigation changed. Please retry.");
  }
  return saved.status === "in_progress" ? result : finished(c, saved);
}
