import User from "../models/User.js";
import Attempt from "../models/Attempt.js";
import Case from "../models/Case.js";
import { progression } from "./rankService.js";
import { reward, trainingXP } from "./scoringService.js";
import { streak } from "./streakService.js";
import { catalog } from "./badgeCatalog.js";
import { evaluate } from "./badgeService.js";
import { award, flush } from "./xpService.js";
export async function settle(c, a) {
  if (a.rankInfo) return a;
  const userId = a.userId;
  for (;;) {
    const user = await User.findById(userId).lean();
    const pending = user.pending?.find(
      (r) => String(r.attemptId) === String(a._id),
    );
    if (pending) await flush(userId, pending);
    const saved = await Attempt.findById(a._id).lean();
    if (saved.rankInfo) return saved;
    if (a.status === "failed")
      return Attempt.findOneAndUpdate(
        { _id: a._id },
        { $set: { rankInfo: progression(user.xp, user.xp) } },
        { returnDocument: "after" },
      ).lean();
    const prior = user.caseStats.find((s) => s.caseId === c.caseId);
    const amount = user.solvedCases.includes(c.caseId)
      ? 0
      : c.isTutorial
        ? trainingXP
        : reward(c.xpReward, a.stars);
    const bonus = a.countsForLeaderboard ? 50 : 0;
    const rankInfo = progression(user.xp, user.xp + amount + bonus);
    const record = {
      caseId: c.caseId,
      bestStars: Math.max(prior?.bestStars || 0, a.stars),
      bestScore: Math.max(prior?.bestScore || 0, a.score),
      solvedAt: prior?.solvedAt || a.completedAt,
      lastAttempt: String(a._id),
    };
    const fields = {
      rank: rankInfo.rankAfter,
      streak: streak(user, a.completedAt),
      caseStats: [
        ...user.caseStats.filter((s) => s.caseId !== c.caseId),
        record,
      ],
      solvedCases: [...new Set([...user.solvedCases, c.caseId])],
    };
    const [cases, failed, dailies, perfect] = await Promise.all([
      Case.find(
        { isPublished: true, isTutorial: { $ne: true } },
        "caseId topic",
      ).lean(),
      Attempt.exists({
        userId,
        caseId: c.caseId,
        status: "failed",
        completedAt: { $lte: a.completedAt },
      }),
      Attempt.countDocuments({ userId, countsForLeaderboard: true }),
      Attempt.countDocuments({ userId, status: "solved", stars: 3 }),
    ]);
    const keys = evaluate({ ...user, ...fields }, a, {
      cases,
      failed,
      dailies,
      perfect,
    });
    const newBadges = catalog(cases).filter((b) => keys.includes(b.key));
    const update = {
      $set: fields,
      $max: { longestStreak: fields.streak, lastActiveDate: a.completedAt },
      $push: {
        badges: {
          $each: keys.map((key) => ({ key, earnedAt: a.completedAt })),
        },
      },
    };
    const result = {
      rankInfo,
      xpAwarded: amount + bonus,
      dailyBonus: bonus,
      newBadges,
    };
    if (
      await award(user, amount, "case_first_solve", {
        attempt: a,
        bonus,
        update,
        result,
      })
    )
      return { ...a, ...result };
  }
}
