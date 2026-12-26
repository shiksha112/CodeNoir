import jwt from "jsonwebtoken";
import env from "../config/env.js";
export const cookie = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/api",
};
export default (id, guest = false, tokenVersion = 0) =>
  jwt.sign({ sub: id, guest, tokenVersion }, env.JWT_SECRET, {
    expiresIn: guest ? "24h" : "7d",
  });
