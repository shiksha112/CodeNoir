import Attempt from "../models/Attempt.js";
import Case from "../models/Case.js";
import XpEvent from "../models/XpEvent.js";
import { catalog } from "./badgeCatalog.js";
import { progression } from "./rankService.js";
import {
  clock,
  dateKey,
  midnight,
  shift,
  timezone,
} from "../utils/calendar.js";
const skills = {
  predict_output: "Output Prediction",
  find_bug: "Debugging",
  alibi_check: "Logical Deduction",
  reconstruct: "Structure Reasoning",
};
const percent = (n, d) => (d ? Math.round((n * 100) / d) : 0);
export function avatars(id) {
  return Array.from({ length: 12 }, (_, i) => String(id) + (i ? "-" + i : ""));
}
function series(rows, key, n) {
  const values = new Map(rows.map((r) => [r._id, r.value]));
  return Object.fromEntries(
    Array.from({ length: n }, (_, i) => {
      const day = shift(key, i - n + 1);
      return [day, values.get(day) || 0];
    }),
  );
}
const groupDay = (field, value) => ({
  $group: {
    _id: {
      $dateToString: {
        date: "$" + field,
        format: "%Y-%m-%d",
        timezone: timezone(),
      },
    },
    value: { $sum: value },
  },
});
export async function profile(u, own, now = clock.now()) {
  const {
    name,
    avatarSeed,
    rank,
    xp,
    streak,
    longestStreak,
    createdAt: joinedAt,
    _id: userId,
  } = u;
  if (!own && u.leaderboardVisible === false) return { name, avatarSeed, rank };
  const key = dateKey(now),
    solved = { $eq: ["$status", "solved"] };
  const counters = {};
  for (const k of Object.keys(skills))
    for (const f of ["correct", "wrong"])
      counters[k + f] = { $sum: "$typeStats." + k + "." + f };
  const [cases, [data], xpRows] = await Promise.all([
    Case.find({ isPublished: true }, "topic title caseId isTutorial").lean(),
    Attempt.aggregate([
      { $match: { userId } },
      {
        $facet: {
          summary: [
            { $match: { status: { $in: ["solved", "failed"] } } },
            {
              $group: {
                _id: null,
                finishedAttempts: { $sum: 1 },
                wins: { $sum: { $cond: [solved, 1, 0] } },
                averageStars: { $avg: "$stars" },
                totalHints: {
                  $sum: { $size: { $ifNull: ["$hintsUsed", []] } },
                },
                averageSolveTime: {
                  $avg: { $cond: [solved, "$timeTaken", null] },
                },
                perfectSolves: {
                  $sum: { $cond: [{ $eq: ["$stars", 3] }, 1, 0] },
                },
              },
            },
          ],
          skills: [
            { $match: { status: { $ne: "abandoned" } } },
            { $group: { _id: null, ...counters } },
          ],
          recent: [
            { $match: { status: { $in: ["solved", "failed"] } } },
            { $sort: { completedAt: -1, _id: -1 } },
            { $limit: 8 },
            {
              $project: {
                _id: 0,
                caseId: 1,
                stars: 1,
                score: 1,
                date: "$completedAt",
              },
            },
          ],
          fastest: [
            { $match: { status: "solved" } },
            { $sort: { timeTaken: 1 } },
            { $limit: 1 },
            { $project: { _id: 0, caseId: 1, timeTaken: 1 } },
          ],
          activity: [
            {
              $match: {
                status: "solved",
                completedAt: { $gte: midnight(shift(key, -83)) },
              },
            },
            groupDay("completedAt", 1),
          ],
        },
      },
    ]),
    XpEvent.aggregate([
      { $match: { userId, createdAt: { $gte: midnight(shift(key, -29)) } } },
      groupDay("createdAt", "$amount"),
    ]),
  ]);
  const s = data.summary[0] || {},
    counts = data.skills[0] || {};
  const title = (r) => ({
    ...r,
    title: cases.find((c) => c.caseId === r.caseId)?.title || r.caseId,
  });
  const regular = cases.filter((c) => !c.isTutorial);
  const badges = catalog(regular).map((b) => {
    const earned = u.badges.find((e) => e.key === b.key);
    return earned
      ? { ...b, earnedAt: earned.earnedAt }
      : { key: b.key, icon: b.icon, hint: b.hint, rarity: b.rarity };
  });
  return {
    userId,
    name,
    avatarSeed,
    rank,
    xp,
    xpToNext: progression(xp, xp).xpToNext,
    streak,
    longestStreak,
    joinedAt,
    ...(own
      ? {
          avatarSeeds: avatars(userId),
          leaderboardVisible: u.leaderboardVisible,
        }
      : {}),
    stats: {
      casesSolved: u.solvedCases.length,
      finishedAttempts: s.finishedAttempts || 0,
      accuracy: percent(s.wins, s.finishedAttempts),
      averageStars: Number((s.averageStars || 0).toFixed(2)),
      totalHints: s.totalHints || 0,
      averageSolveTime: Math.round(s.averageSolveTime || 0),
      fastestSolve: data.fastest.length ? title(data.fastest[0]) : null,
      perfectSolves: s.perfectSolves || 0,
    },
    skills: Object.entries(skills).map(([k, label]) => {
      const correct = counts[k + "correct"] || 0;
      return {
        label,
        score:
          k === "reconstruct" && !correct && !counts[k + "wrong"]
            ? null
            : percent(correct, correct + (counts[k + "wrong"] || 0)),
      };
    }),
    topics: [...new Set(regular.map((c) => c.topic))].map((topic) => {
      const rows = regular.filter((c) => c.topic === topic);
      return {
        topic,
        possible: rows.length * 3,
        earned: rows.reduce(
          (n, c) =>
            n +
            (u.caseStats.find((s) => s.caseId === c.caseId)?.bestStars || 0),
          0,
        ),
      };
    }),
    badges,
    recentCases: data.recent.map((r) => ({
      ...title(r),
      rewatchUrl: "/cases/" + encodeURIComponent(r.caseId) + "/replay",
    })),
    activity: series(data.activity, key, 84),
    xpHistory: series(xpRows, key, 30),
  };
}
