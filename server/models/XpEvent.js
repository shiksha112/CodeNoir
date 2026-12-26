import mongoose from "mongoose";
const ref = mongoose.Schema.Types.ObjectId;
const schema = new mongoose.Schema({
  userId: { type: ref, required: true },
  amount: { type: Number, required: true, min: 1 },
  reason: {
    type: String,
    enum: ["case_first_solve", "daily_bonus"],
    required: true,
  },
  caseId: String,
  attemptId: { type: ref, required: true },
  createdAt: { type: Date, required: true },
});
schema.index({ attemptId: 1, reason: 1 }, { unique: true });
schema.index({ userId: 1, createdAt: 1 });
schema.index({ createdAt: 1 });
export default mongoose.model("XpEvent", schema);
