import { randomBytes, createHash } from "node:crypto";
import sanitize from "express-mongo-sanitize";
import ApiError from "../utils/ApiError.js";
export function csrf(req, res, next) {
  const t = req.cookies.csrf;
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    if (!t && req.path === "/api/auth/me")
      res.cookie("csrf", randomBytes(32).toString("hex"), {
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
      });
  } else if (!/^[a-f0-9]{64}$/.test(t || "") || t !== req.get("X-CSRF-Token"))
    return next(new ApiError(403, "Refresh this page and try again"));
  next();
}
export function safeInput(req, res, next) {
  const query = req.query;
  if (
    sanitize.has(req.body || {}) ||
    sanitize.has(query) ||
    Object.values(query).some(Array.isArray)
  )
    return next(new ApiError(400, "Invalid input"));
  Object.defineProperty(req, "query", {
    value: query,
    writable: true,
    configurable: true,
  });
  next();
}
const failures = new Map();
export function lockout(req, res, next) {
  const now = Date.now(),
    key = createHash("sha256")
      .update(JSON.stringify([req.ip, req.body.email]))
      .digest("hex");
  for (const [k, row] of failures) if (row.until <= now) failures.delete(k);
  const row = failures.get(key) ?? { n: 0, until: now + 900000 };
  if (row.n >= 5) return next(new ApiError(429, "Incorrect email or password"));
  row.n++;
  failures.set(key, row);
  res.once("finish", () => {
    if (res.statusCode === 200) failures.delete(key);
    else if (res.statusCode !== 401) row.n--;
  });
  next();
}
