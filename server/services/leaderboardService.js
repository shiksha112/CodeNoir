import { trainingXP } from "./scoringService.js";
import User from "../models/User.js";
import Attempt from "../models/Attempt.js";
import XpEvent from "../models/XpEvent.js";
import {
  clock,
  dateKey,
  getDailyKey,
  midnight,
  monday,
  shift,
} from "../utils/calendar.js";
const cache = new Map();
export const clearBoards = () => cache.clear();
const identity = {
  name: 1,
  rank: 1,
  avatarSeed: 1,
  leaderboardVisible: 1,
  createdAt: 1,
};
function source(type, day) {
  if (type === "alltime")
    return [
      User,
      [
        { $match: { isGuest: { $ne: true } } },
        {
          $project: {
            ...identity,
            userId: "$_id",
            value: {
              $subtract: [
                "$xp",
                {
                  $cond: [
                    { $in: ["case-000", { $ifNull: ["$solvedCases", []] }] },
                    trainingXP,
                    0,
                  ],
                },
              ],
            },
          },
        },
      ],
    ];
  const week = monday(day);
  const daily = type === "daily";
  return [
    daily ? Attempt : XpEvent,
    [
      ...(daily
        ? [
            { $match: { dailyDateKey: day, countsForLeaderboard: true } },
            {
              $project: {
                userId: 1,
                score: 1,
                timeTaken: 1,
                completedAt: 1,
                value: "$score",
              },
            },
          ]
        : [
            {
              $match: {
                caseId: { $ne: "case-000" },
                createdAt: {
                  $gte: midnight(week),
                  $lt: midnight(shift(week, 7)),
                },
              },
            },
            { $group: { _id: "$userId", value: { $sum: "$amount" } } },
            { $set: { userId: "$_id" } },
          ]),
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          pipeline: [
            { $match: { isGuest: { $ne: true } } },
            { $project: identity },
          ],
          as: "person",
        },
      },
      { $unwind: "$person" },
      { $replaceWith: { $mergeObjects: ["$$ROOT", "$person"] } },
      { $unset: "person" },
    ],
  ];
}
export async function board(userId, { type, page, limit }, now = clock.now()) {
  const day = type === "daily" ? getDailyKey(now) : dateKey(now),
    key = [type, page, limit, type === "weekly" ? monday(day) : day].join("/");
  const [model, base] = source(type, day);
  const sort =
    type === "daily"
      ? { value: -1, timeTaken: 1, completedAt: 1, userId: 1 }
      : { value: -1, createdAt: 1, userId: 1 };
  const visible = { $match: { leaderboardVisible: { $ne: false } } };
  const skip = (page - 1) * limit;
  for (const [k, v] of cache) if (v.until <= +now) cache.delete(k);
  let cached = cache.get(key);
  if (!cached) {
    // All-time ranking uses competitive XP after excluding Training Day.
    const ordered =
      type === "alltime"
        ? [...base, { $sort: sort }]
        : type === "daily"
          ? [
              base[0],
              { $sort: { score: -1, timeTaken: 1, completedAt: 1, userId: 1 } },
              ...base.slice(1),
            ]
          : base;
    const [facet] = await model.aggregate([
      ...ordered,
      visible,
      {
        $facet: {
          total: [{ $count: "n" }],
          rows: [
            ...(type === "weekly" ? [{ $sort: sort }] : []),
            { $skip: skip },
            { $limit: limit },
            {
              $project: {
                _id: 0,
                userId: 1,
                name: 1,
                avatarSeed: 1,
                rank: 1,
                value: 1,
                score: 1,
                timeTaken: 1,
              },
            },
          ],
        },
      },
    ]);
    cached = {
      until: +now + 30000,
      total: facet.total[0]?.n || 0,
      entries: facet.rows.map((r, i) => ({ ...r, position: skip + i + 1 })),
    };
    cache.set(key, cached);
  }
  // A cached page must not expose someone who has since opted out.
  const hidden = new Set(
    (
      await User.find({
        _id: { $in: cached.entries.map((r) => r.userId) },
        leaderboardVisible: false,
      }).distinct("_id")
    ).map(String),
  );
  const entries = cached.entries.filter((r) => !hidden.has(String(r.userId)));
  const [mine] = await model.aggregate([
    ...base,
    { $match: { userId } },
    { $limit: 1 },
  ]);
  let me = null;
  if (mine) {
    const prefix = {},
      ahead = [];
    for (const [field, dir] of Object.entries(sort)) {
      ahead.push({
        ...prefix,
        [field]: { [dir === 1 ? "$lt" : "$gt"]: mine[field] },
      });
      prefix[field] = mine[field];
    }
    const [count] = await model.aggregate([
      ...base,
      visible,
      { $match: { $or: ahead } },
      { $count: "n" },
    ]);
    me = { position: (count?.n || 0) + 1, value: mine.value };
  }
  return { type, entries, me, total: cached.total };
}
