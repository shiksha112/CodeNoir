import mongoose from "mongoose";
const count = { type: Number, default: 0 };
const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  caseId: { type: String, required: true },
  isTutorial: Boolean,
  guestPlay: Boolean,
  caseVersion: Number,
  mode: { type: String, enum: ["story", "daily"], default: "story" },
  dailyDateKey: String,
  countsForLeaderboard: { type: Boolean, default: false },
  dailyBonus: count,
  newBadges: [mongoose.Schema.Types.Mixed],
  board: {
    type: mongoose.Schema.Types.Mixed,
    default: () => ({ rev: 0, nodes: [], links: [] }),
  },
  boardBonus: count,
  typeStats: Object.fromEntries(
    [
      "predict_output",
      "find_bug",
      "alibi_check",
      "reconstruct",
      "interrogation",
    ].map((k) => [k, { correct: count, wrong: count }]),
  ),
  status: {
    type: String,
    enum: ["in_progress", "solved", "failed", "abandoned"],
    default: "in_progress",
  },
  startedAt: { type: Date, default: Date.now },
  completedAt: Date,
  apRemaining: { type: Number, required: true, min: 0 },
  inspectedClues: [String],
  solvedClues: [String],
  hintsUsed: [String],
  wrongClueAnswers: count,
  wrongAccusations: count,
  accusedSuspects: [String],
  score: count,
  stars: count,
  timeTaken: count,
  xpAwarded: count,
  rankInfo: mongoose.Schema.Types.Mixed,
});
schema.index(
  { userId: 1, caseId: 1, mode: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: "in_progress" } },
);
schema.index(
  { userId: 1, dailyDateKey: 1 },
  { unique: true, partialFilterExpression: { countsForLeaderboard: true } },
);
schema.index({
  dailyDateKey: 1,
  countsForLeaderboard: 1,
  score: -1,
  timeTaken: 1,
  completedAt: 1,
  userId: 1,
});
schema.index({ userId: 1, completedAt: -1 });
schema.index({ userId: 1, caseId: 1, mode: 1, _id: -1 });
export default mongoose.model("Attempt", schema);
