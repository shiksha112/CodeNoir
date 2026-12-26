import User from "../models/User.js";
import Attempt from "../models/Attempt.js";
import XpEvent from "../models/XpEvent.js";
// Daily entries live on attempts. Keep the expired owner until both deletes succeed so cleanup can retry.
export async function cleanupGuests(now = new Date()) {
  const expired = { isGuest: true, expiresAt: { $lte: now } };
  let count = 0;
  for await (const { _id } of User.find(expired, "_id").lean().cursor()) {
    await Promise.all([
      Attempt.deleteMany({ userId: _id }),
      XpEvent.deleteMany({ userId: _id }),
    ]);
    count += (await User.deleteOne({ _id, ...expired })).deletedCount;
  }
  return count;
}
