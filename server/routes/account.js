import { Router } from "express";
import { z } from "zod";
import bcrypt from "bcrypt";
import { rateLimit } from "express-rate-limit";
import { settings } from "../validators/settings.js";
import validate from "../middleware/validate.js";
import auth from "../middleware/auth.js";
import wrap from "../utils/asyncHandler.js";
import ApiError from "../utils/ApiError.js";
import { cookie } from "../utils/generateToken.js";
import Attempt from "../models/Attempt.js";
import XpEvent from "../models/XpEvent.js";
import User from "../models/User.js";
import { clearBoards } from "../services/leaderboardService.js";
import { clearPublic } from "./public.js";
const throttle = rateLimit({
  windowMs: 60000,
  limit: 30,
  keyGenerator: (req) => req.user.id,
});
export default Router()
  .patch(
    "/settings",
    auth,
    throttle,
    validate(z.strictObject({ settings })),
    wrap(async ({ user, body }, res) => {
      await User.updateOne(
        { _id: user._id },
        { $set: { settings: body.settings } },
      );
      res.json({ success: true, data: body.settings });
    }),
  )
  .get(
    "/export",
    auth,
    throttle,
    wrap(async ({ user }, res) => {
      const userId = user._id;
      const [attempts, events, profile] = await Promise.all([
        Attempt.find({ userId }, "-__v").lean(),
        XpEvent.find({ userId }, "-__v").lean(),
        User.findById(
          userId,
          "-passwordHash -pending -tokenVersion -__v",
        ).lean(),
      ]);
      res.attachment("codenoir.json").json({ profile, attempts, events });
    }),
  )
  .delete(
    "/",
    auth,
    throttle,
    validate(z.strictObject({ password: z.string().min(8).max(72) })),
    wrap(async ({ user, body }, res) => {
      if (user.isGuest) throw new ApiError(403, "Account required");
      const u = await User.findById(user.id).select("+passwordHash");
      if (!(await bcrypt.compare(body.password, u.passwordHash)))
        throw new ApiError(403, "Incorrect password");
      const userId = user._id;
      if (
        !(await User.deleteOne({ _id: userId, passwordHash: u.passwordHash }))
          .deletedCount
      )
        throw new ApiError(409, "Account changed");
      await Promise.all([
        Attempt.deleteMany({ userId }),
        XpEvent.deleteMany({ userId }),
      ]);
      clearBoards();
      clearPublic();
      res.clearCookie("session", cookie).json({ success: true });
    }),
  );
