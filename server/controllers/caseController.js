import Attempt from "../models/Attempt.js";
import { run } from "../services/attemptService.js";
import { daily } from "../services/dailyService.js";
import { clock } from "../utils/calendar.js";
async function progress(user, c, mode = "story") {
  const latest = await Attempt.findOne({
    userId: user._id,
    caseId: c.caseId,
    mode,
  })
    .sort({ _id: -1 })
    .select("status")
    .lean();
  const best = user.caseStats.find((s) => s.caseId === c.caseId);
  return {
    canRewatch: !!(await Attempt.exists({
      userId: user._id,
      caseId: c.caseId,
      status: { $in: ["solved", "failed"] },
    })),
    status: latest?.status || "new",
    bestStars: best?.bestStars || 0,
    bestScore: best?.bestScore || 0,
  };
}
export const game =
  (action) =>
  async ({ user, params, body, query }, res) => {
    const now = clock.now();
    let mode = action === "start" ? body.mode || "story" : query.mode;
    if (mode === undefined && action !== "replay") {
      const latest = await Attempt.findOne({
        userId: user._id,
        caseId: params.caseId,
      })
        .sort({ _id: -1 })
        .select("mode")
        .lean();
      mode = latest?.mode;
    }
    mode ??= "story";
    if (!["daily", "story"].includes(mode))
      throw new ApiError(400, "Invalid mode");
    const c = await find(params, user, mode, action, now);
    res.json({
      success: true,
      data: await run(c, user._id, action, params.clueId, body, mode, now),
    });
  };
import Case from "../models/Case.js";
import { summary, briefing } from "../services/caseSanitizer.js";
import { locked } from "../services/rankService.js";
import ApiError from "../utils/ApiError.js";
export async function list({ user }, res) {
  const rows = await Case.find({ isPublished: true })
    .sort({ order: 1 })
    .limit(100)
    .lean();
  res.json({
    success: true,
    data: await Promise.all(
      rows.map(async (c) => ({
        ...summary(c, user.rank),
        ...(await progress(user, c)),
      })),
    ),
  });
}
async function find(
  params,
  user,
  mode = "story",
  action = "briefing",
  now = clock.now(),
) {
  const c = await Case.findOne({
    caseId: params.caseId,
    isPublished: true,
  }).lean();
  if (!c) throw new ApiError(404, "Case not found");
  if (mode === "daily") {
    if (
      ["briefing", "start"].includes(action) &&
      (await daily(now)).caseId !== c.caseId
    )
      throw new ApiError(403, "This is not today’s case");
  } else if (action !== "replay" && locked(user.rank, c.unlockRank))
    throw new ApiError(403, "Case locked");
  return c;
}
export async function detail({ params, user, query }, res) {
  const mode = query.mode === "daily" ? "daily" : "story";
  const c = await find(params, user, mode);
  res.json({
    success: true,
    data: { ...briefing(c, user.rank), ...(await progress(user, c, mode)) },
  });
}
