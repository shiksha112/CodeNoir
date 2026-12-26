import { Router } from "express";
import { z } from "zod";
import User from "../models/User.js";
import { today } from "../services/dailyService.js";
import { board } from "../services/leaderboardService.js";
import { avatars, profile } from "../services/statsService.js";
import auth from "../middleware/auth.js";
import ApiError from "../utils/ApiError.js";
import wrap from "../utils/asyncHandler.js";
const respond = (fn) => [
  auth,
  wrap(async (req, res) => res.json({ success: true, data: await fn(req) })),
];
function parse(schema, body) {
  const result = schema.safeParse(body);
  if (!result.success) throw new ApiError(400, "Invalid input");
  return result.data;
}
const pagination = z.strictObject({
  type: z.enum(["daily", "weekly", "alltime"]).default("daily"),
  page: z.coerce.number().int().positive().max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export default Router()
  .get("/daily", ...respond((req) => today(req.user._id)))
  .get(
    "/leaderboard",
    ...respond((req) => board(req.user._id, parse(pagination, req.query))),
  )
  .get("/users/me/profile", ...respond((req) => profile(req.user, true)))
  .get(
    "/users/:userId/profile",
    wrap(async (req, res) => {
      const id = parse(z.string().regex(/^[a-f0-9]{24}$/i), req.params.userId);
      const user = await User.findById(id);
      if (!user || user.isGuest) throw new ApiError(404, "Detective not found");
      res.json({ success: true, data: await profile(user, false) });
    }),
  )
  .patch(
    "/users/me/onboarding",
    ...respond(async (req) => {
      const flags = parse(
        z
          .strictObject({
            tourDone: z.boolean().optional(),
            welcomeDismissed: z.boolean().optional(),
          })
          .refine((v) => Object.keys(v).length),
        req.body,
      );
      const fields = Object.fromEntries(
        Object.entries(flags).map(([k, v]) => ["onboarding." + k, v]),
      );
      return (
        await User.findByIdAndUpdate(
          req.user.id,
          { $set: fields },
          { returnDocument: "after" },
        )
      ).onboarding;
    }),
  )
  .patch(
    "/users/me",
    ...respond(async (req) => {
      const fields = parse(
        z
          .strictObject({
            name: z.string().trim().min(2).max(30).optional(),
            avatarSeed: z.enum(avatars(req.user.id)).optional(),
            leaderboardVisible: z.boolean().optional(),
          })
          .refine((v) => Object.keys(v).length),
        req.body,
      );
      const u = await User.findByIdAndUpdate(
        req.user.id,
        { $set: fields },
        { returnDocument: "after" },
      );
      return profile(u, true);
    }),
  );
