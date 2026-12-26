import mongoose from "mongoose";
export default mongoose.model(
  "DailyCase",
  new mongoose.Schema({
    dateKey: { type: String, unique: true, required: true },
    caseId: { type: String, required: true },
    createdAt: Date,
  }),
);
