import { Router } from "express";
import { z } from "zod";
import validate from "../middleware/validate.js";
import auth from "../middleware/auth.js";
import wrap from "../utils/asyncHandler.js";
import { rateLimit } from "express-rate-limit";
import { lockout } from "../middleware/security.js";
import {
  revoke,
  guest,
  upgrade,
  login,
  register,
  me,
  logout,
} from "../controllers/authController.js";
const credentials = z.strictObject({
  email: z.string().trim().email().toLowerCase(),
  password: z
    .string()
    .min(8)
    .refine((s) => Buffer.byteLength(s) <= 72, "Password exceeds 72 bytes"),
});
export default Router()
  .post(
    "/change-password",
    auth,
    validate(
      z
        .strictObject({
          currentPassword: credentials.shape.password,
          newPassword: credentials.shape.password,
        })
        .refine((v) => v.currentPassword !== v.newPassword),
    ),
    wrap(revoke),
  )
  .post("/logout-all", auth, validate(z.strictObject({})), wrap(revoke))
  .post(
    "/guest",
    rateLimit({
      windowMs: 3600000,
      limit: 5,
      message: { message: "Guest limit reached. Try again in an hour." },
    }),
    validate(z.strictObject({})),
    wrap(guest),
  )
  .post(
    "/guest/upgrade",
    auth,
    validate(credentials.extend({ name: z.string().trim().min(1).max(60) })),
    wrap(upgrade),
  )
  .post(
    "/register",
    validate(credentials.extend({ name: z.string().trim().min(1).max(60) })),
    wrap(register),
  )
  .post("/login", validate(credentials), lockout, wrap(login))
  .post("/logout", validate(z.strictObject({})), logout)
  .get(
    "/me",
    (req, res, next) => {
      if (
        req.query.probe === "1" &&
        !req.cookies.session &&
        !req.get("Authorization")
      ) {
        return res.json({ success: true, data: null });
      }
      next();
    },
    auth,
    me,
  );
