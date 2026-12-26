import mongoose from "mongoose";
import { ranks } from "../services/rankService.js";
export default mongoose.model(
  "User",
  new mongoose.Schema({
    name: String,
    tokenVersion: { type: Number, default: 0 },
    settings: mongoose.Schema.Types.Mixed,
    isGuest: { type: Boolean, default: false },
    expiresAt: { type: Date, index: true },
    onboarding: {
      tourDone: { type: Boolean, default: false },
      welcomeDismissed: { type: Boolean, default: false },
    },
    email: {
      type: String,
      required: function () {
        return !this.isGuest;
      },
      lowercase: true,
    },
    passwordHash: {
      type: String,
      required: function () {
        return !this.isGuest;
      },
      select: false,
    },
    xp: { type: Number, default: 0 },
    rank: { type: String, enum: ranks, default: "Rookie" },
    streak: { type: Number, default: 0 },
    lastActiveDate: Date,
    badges: [{ _id: false, key: String, earnedAt: Date }],
    longestStreak: { type: Number, default: 0 },
    avatarSeed: {
      type: String,
      default: function () {
        return String(this._id);
      },
    },
    leaderboardVisible: { type: Boolean, default: true },
    pending: [mongoose.Schema.Types.Mixed],
    solvedCases: [String],
    caseStats: [
      {
        caseId: String,
        bestScore: Number,
        bestStars: Number,
        solvedAt: Date,
        lastAttempt: String,
        receipt: mongoose.Schema.Types.Mixed,
      },
    ],
    createdAt: { type: Date, default: Date.now },
  })
    .index({ email: 1 }, { unique: true, sparse: true, name: "email_sparse" })
    .index({ xp: -1, createdAt: 1, _id: 1 }),
);
