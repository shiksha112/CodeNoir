import { rateLimit } from "express-rate-limit";
export default (limit) =>
  rateLimit({
    windowMs: 900000,
    limit,
    message: { success: false, message: "Too many requests. Try again later." },
  });
