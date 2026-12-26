import { z } from "zod";
import { Router } from "express";
import auth from "../middleware/auth.js";
import wrap from "../utils/asyncHandler.js";
import { rateLimit } from "express-rate-limit";
import validate from "../middleware/validate.js";
import { empty, accusation } from "../validators/game.js";
const throttle = rateLimit({
  limit: 30,
  windowMs: 60000,
  keyGenerator: (req) => req.user.id,
  message: { success: false, message: "Take a moment. Try again in a minute." },
});
import { list, detail, game } from "../controllers/caseController.js";
export default Router()
  .use(auth)
  .get("/:caseId/board", wrap(game("board")))
  .put(
    "/:caseId/board",
    rateLimit({
      limit: 60,
      windowMs: 60000,
      keyGenerator: (req) => req.user.id,
    }),
    wrap(game("saveBoard")),
  )
  .post(
    "/:caseId/start",
    validate(z.strictObject({ mode: z.enum(["story", "daily"]).optional() })),
    wrap(game("start")),
  )
  .get("/:caseId/attempt", wrap(game("attempt")))
  .get("/:caseId/replay", wrap(game("replay")))
  .get("/:caseId/verdict", wrap(game("verdict")))
  .post("/:caseId/accuse", throttle, validate(accusation), wrap(game("accuse")))
  .post(
    "/:caseId/clues/:clueId/inspect",
    validate(empty),
    wrap(game("inspect")),
  )
  .post("/:caseId/clues/:clueId/answer", throttle, wrap(game("answer")))
  .post(
    "/:caseId/clues/:clueId/hint",
    throttle,
    validate(empty),
    wrap(game("hint")),
  )
  .get("/", wrap(list))
  .get("/:caseId", wrap(detail));
