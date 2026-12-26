import connect from "../config/db.js";
import Attempt from "../models/Attempt.js";
import User from "../models/User.js";
import XpEvent from "../models/XpEvent.js";
import DailyCase from "../models/DailyCase.js";
import mongoose from "mongoose";
const db = await connect();
try {
  const userId = new mongoose.Types.ObjectId();
  const queries = {
    leaderboard: User.find().sort({ xp: -1, createdAt: 1, _id: 1 }).limit(50),
    weekly: XpEvent.find({ createdAt: { $gte: new Date() } }),
    daily: DailyCase.findOne({ dateKey: "2030-01-01" }),
    profile: Attempt.find({ userId }).sort({ completedAt: -1 }),
    latest: Attempt.findOne({ userId, caseId: "case-001", mode: "story" }).sort(
      { _id: -1 },
    ),
    attempt: Attempt.findOne({
      userId,
      caseId: "case-001",
      mode: "story",
      status: "in_progress",
    }),
  };
  for (const [name, query] of Object.entries(queries)) {
    const result = await query.explain("executionStats");
    const plan = JSON.stringify(result.queryPlanner.winningPlan);
    console.info(
      name,
      plan.match(/"indexName":"([^"]+)"/)?.[1] || "COLLSCAN",
      result.executionStats.totalDocsExamined,
    );
  }
} finally {
  await db.disconnect();
}
