import { progression } from "../services/rankService.js";
import bcrypt from "bcrypt";
import User from "../models/User.js";
import token, { cookie } from "../utils/generateToken.js";
import ApiError from "../utils/ApiError.js";
function send(
  res,
  {
    id,
    isGuest,
    expiresAt,
    onboarding,
    settings,
    name,
    email,
    xp,
    rank,
    streak,
    badges,
    solvedCases,
    avatarSeed,
  },
) {
  res.json({
    success: true,
    data: {
      id,
      isGuest,
      expiresAt,
      onboarding,
      settings,
      name,
      email,
      xp,
      rank,
      streak,
      badges,
      solvedCases,
      avatarSeed,
      xpToNext: progression(xp, xp).xpToNext,
    },
  });
}
function issue(res, user) {
  res.cookie("session", token(user.id, user.isGuest, user.tokenVersion), {
    ...cookie,
    maxAge: user.isGuest ? 86400000 : 604800000,
  });
  send(res, user);
}
export async function register({ body: { name, email, password } }, res) {
  issue(
    res.status(201),
    await User.create({
      name,
      email,
      passwordHash: await bcrypt.hash(password, 12),
    }),
  );
}
export async function login({ body: { email, password } }, res) {
  const user = await User.findOne({ email }).select("+passwordHash");
  if (!user || !(await bcrypt.compare(password, user.passwordHash)))
    throw new ApiError(401, "Incorrect email or password");
  issue(res, user);
}
import { randomInt } from "node:crypto";
export async function guest(req, res) {
  issue(
    res.status(201),
    await User.create({
      isGuest: true,
      name: "Guest Detective #" + randomInt(1000, 10000),
      expiresAt: new Date(Date.now() + 86400000),
    }),
  );
}
export async function upgrade({ user, body: { name, email, password } }, res) {
  if (!user.isGuest) throw new ApiError(403, "Guest session required");
  const passwordHash = await bcrypt.hash(password, 12);
  const saved = await User.findOneAndUpdate(
    { _id: user._id, isGuest: true, expiresAt: { $gt: new Date() } },
    {
      $set: { name, email, passwordHash, isGuest: false },
      $unset: { expiresAt: 1 },
      $inc: { __v: 1 },
    },
    { returnDocument: "after" },
  );
  if (!saved) throw new ApiError(409, "Guest session ended");
  issue(res, saved);
}
export async function revoke({ user, body }, res) {
  const filter = { _id: user._id },
    update = { $inc: { tokenVersion: 1 } };
  if (body.currentPassword) {
    if (user.isGuest) throw new ApiError(403, "Account required");
    const account = await User.findById(user.id).select("+passwordHash");
    if (!(await bcrypt.compare(body.currentPassword, account.passwordHash)))
      throw new ApiError(403, "Incorrect password");
    filter.passwordHash = account.passwordHash;
    update.$set = { passwordHash: await bcrypt.hash(body.newPassword, 12) };
  }
  if (!(await User.updateOne(filter, update)).modifiedCount)
    throw new ApiError(409, "Account changed");
  logout(null, res);
}
export function me(req, res) {
  send(res, req.user);
}
export function logout(req, res) {
  res.clearCookie("session", cookie).json({ success: true });
}
