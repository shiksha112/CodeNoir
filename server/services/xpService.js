import mongoose from "mongoose";
import XpEvent from "../models/XpEvent.js";
import User from "../models/User.js";
import Attempt from "../models/Attempt.js";

// On standalone Mongo the user write includes a durable pending receipt.
// Replay it after an interruption before removing it from the user.
export async function flush(userId, receipt, session) {
  const { attemptId, events, result } = receipt;
  for (const e of events)
    await XpEvent.updateOne(
      { attemptId, reason: e.reason },
      { $setOnInsert: { ...e, attemptId, userId } },
      { upsert: true, session },
    );
  await Attempt.updateOne(
    { _id: attemptId, userId, rankInfo: { $exists: false } },
    { $set: result },
    { session },
  );
  await User.updateOne(
    { _id: userId },
    { $pull: { pending: { attemptId } } },
    { session },
  );
}
export async function award(user, amount, reason, ctx) {
  const { attempt, update, result, bonus } = ctx;
  const events = [];
  function add(value, kind) {
    if (value)
      events.push({
        amount: value,
        reason: kind,
        caseId: attempt.caseId,
        createdAt: attempt.completedAt,
      });
  }
  add(amount, reason);
  add(bonus, "daily_bonus");
  const receipt = { attemptId: attempt._id, events, result };
  const filter = {
    _id: user._id,
    __v: user.__v,
    "pending.attemptId": { $ne: attempt._id },
  };
  if (result.newBadges.length)
    filter["badges.key"] = { $nin: result.newBadges.map((b) => b.key) };
  async function write(session) {
    const changed = await User.updateOne(
      filter,
      {
        ...update,
        $inc: { __v: 1, xp: amount + bonus },
        $push: { pending: receipt, ...update.$push },
      },
      { session },
    );
    if (!changed.modifiedCount) return false;
    await flush(user._id, receipt, session);
    return true;
  }
  const topology = mongoose.connection.getClient().topology?.description.type;
  return ["ReplicaSetWithPrimary", "Sharded"].includes(topology)
    ? mongoose.connection.transaction(write)
    : write();
}
