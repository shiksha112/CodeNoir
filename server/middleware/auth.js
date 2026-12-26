import jwt from "jsonwebtoken";
import User from "../models/User.js";
import env from "../config/env.js";
import ApiError from "../utils/ApiError.js";
import wrap from "../utils/asyncHandler.js";
export default wrap(async (req, res, next) => {
  const denied = new ApiError(401, "Sign in to access this file");
  let payload;
  try {
    payload = jwt.verify(
      req.cookies.session ||
        req.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1],
      env.JWT_SECRET,
      { algorithms: ["HS256"] },
    );
  } catch {
    throw denied;
  }
  req.user = await User.findById(payload.sub);
  if (
    !req.user ||
    (payload.tokenVersion ?? 0) !== (req.user.tokenVersion ?? 0) ||
    !!payload.guest !== !!req.user.isGuest ||
    (req.user.isGuest && !(req.user.expiresAt > new Date()))
  )
    throw denied;
  next();
});
