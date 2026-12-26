import { capture } from "../services/log.js";
import ApiError from "../utils/ApiError.js";
export function missing(req, res, next) {
  next(new ApiError(404, "File not found"));
}
export function errorHandler(err, req, res, next) {
  if (!err.status && err.code !== 11000) {
    req.log?.error({ type: err.name }, "Unhandled request error");
    capture(err, req.id);
  }
  if (res.headersSent) return next(err);
  if (err.code === "rev_mismatch")
    return res.status(409).json({ code: err.code, board: err.board });
  if (err.code === 11000) err = new ApiError(409, "Email already registered");
  if (!(err instanceof ApiError))
    err =
      err.status >= 400 && err.status < 500
        ? new ApiError(err.status, "Invalid request")
        : new ApiError(500, "Internal server error");
  res.status(err.status).json({
    success: false,
    message: err.message,
    ...(err.status >= 500 ? { requestId: req.id } : {}),
  });
}
