import connect from "../config/db.js";
import User from "../models/User.js";
import Attempt from "../models/Attempt.js";
import XpEvent from "../models/XpEvent.js";
import DailyCase from "../models/DailyCase.js";
import { flush } from "../services/xpService.js";
const db = await connect();
try {
  await Promise.all(
    [User, Attempt, XpEvent, DailyCase].map((m) => m.createIndexes()),
  );
  let changes = 0;
  for await (const u of User.collection.find({})) {
    const fields = {};
    if (u.badges?.some((b) => typeof b === "string"))
      fields.badges = u.badges.map((b) =>
        typeof b === "string" ? { key: b, earnedAt: u.createdAt } : b,
      );
    if (u.longestStreak == null) fields.longestStreak = u.streak || 0;
    if (!u.avatarSeed) fields.avatarSeed = String(u._id);
    if (u.leaderboardVisible == null) fields.leaderboardVisible = true;
    if (Object.keys(fields).length)
      changes += (
        await User.collection.updateOne({ _id: u._id }, { $set: fields })
      ).modifiedCount;
    for (const receipt of u.pending || []) await flush(u._id, receipt);
  }
  changes += (
    await Attempt.updateMany(
      { mode: { $exists: false } },
      { $set: { mode: "story", countsForLeaderboard: false } },
    )
  ).modifiedCount;
  const old = (await Attempt.collection.indexes()).find(
    (i) =>
      i.name === "userId_1_caseId_1_status_1" &&
      i.unique &&
      i.partialFilterExpression?.status === "in_progress",
  );
  if (old) await Attempt.collection.dropIndex(old.name);
  for await (const a of Attempt.find({
    status: "solved",
    xpAwarded: { $gt: 0 },
  }).lean()) {
    for (const [reason, amount] of [
      ["case_first_solve", a.xpAwarded - (a.dailyBonus || 0)],
      ["daily_bonus", a.dailyBonus],
    ]) {
      if (!amount) continue;
      changes += (
        await XpEvent.updateOne(
          { attemptId: a._id, reason },
          {
            $setOnInsert: {
              userId: a.userId,
              caseId: a.caseId,
              createdAt: a.completedAt,
              amount,
            },
          },
          { upsert: true },
        )
      ).upsertedCount;
    }
  }
  const mismatches = await User.aggregate([
    {
      $lookup: {
        from: XpEvent.collection.name,
        localField: "_id",
        foreignField: "userId",
        as: "ledger",
      },
    },
    { $match: { $expr: { $ne: ["$xp", { $sum: "$ledger.amount" }] } } },
    { $count: "n" },
  ]);
  console.info("Phase 4 changes:", changes);
  if (mismatches.length)
    throw Error(
      "Inconsistent historical XP for " +
        mismatches[0].n +
        " users. Review before changing totals.",
    );
} finally {
  await db.disconnect();
}
