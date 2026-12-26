import ApiError from "../utils/ApiError.js";
import { correct, suspect } from "./validationService.js";
import { review } from "./boardService.js";
import { score } from "./scoringService.js";
export const conflict = (message) => new ApiError(409, message);
export function state(c, a, id) {
  if (a.solvedClues.includes(id)) return "solved";
  if (a.inspectedClues.includes(id)) return "inspected";
  const parents = c.clues.filter((k) => k.unlocks.includes(id));
  return !parents.length || parents.some((p) => a.solvedClues.includes(p.id))
    ? "available"
    : "sealed";
}
export function inspect(c, a, k) {
  if (state(c, a, k.id) === "sealed") throw conflict("Evidence is locked");
  if (a.inspectedClues.includes(k.id)) return;
  if (a.apRemaining < k.cost) throw conflict("Insufficient AP");
  a.apRemaining -= k.cost;
  a.inspectedClues.push(k.id);
}
export function answer(c, a, k, body) {
  if (state(c, a, k.id) !== "inspected")
    throw conflict("Inspect an unsolved clue first");
  const ok = correct(c, k, body);
  if (ok) a.solvedClues.push(k.id);
  else a.wrongClueAnswers++;
  return ok;
}
// Unlocks are alternatives. Track the cheapest path to each clue from
// a fresh case, independent of the current player's remaining AP.
function hasReachableDecisive(c) {
  const children = new Set(c.clues.flatMap((k) => k.unlocks));
  const byId = new Map(c.clues.map((k) => [k.id, k]));
  const queue = c.clues
    .filter((k) => !children.has(k.id))
    .map((k) => [k, k.cost]);
  const cheapest = new Map();
  for (const [k, cost] of queue) {
    if (cost > c.actionPoints || cost >= (cheapest.get(k.id) ?? Infinity))
      continue;
    if (k.isDecisive) return true;
    cheapest.set(k.id, cost);
    for (const id of k.unlocks) {
      const next = byId.get(id);
      if (next) queue.push([next, cost + next.cost]);
    }
  }
  return false;
}

export function evidence(c, a) {
  // Only answer() records solves. A hint provides guidance, never a solve.
  const solved = new Set(a.solvedClues);
  const findings = c.clues.filter((k) => solved.has(k.id));
  const required = c.isTutorial ? 0 : 2;
  const needsDecisive =
    !c.isTutorial &&
    !findings.some((k) => k.isDecisive) &&
    hasReachableDecisive(c);
  return {
    solved: findings.length,
    required,
    needsDecisive,
    eligible: findings.length >= required && !needsDecisive,
  };
}

export function accuse(c, a, id, now = new Date()) {
  const gate = evidence(c, a);
  if (!gate.eligible)
    throw conflict(
      "Solve " +
        gate.required +
        " clues before accusing (" +
        gate.solved +
        " solved)." +
        (gate.needsDecisive ? " A decisive finding is still required." : ""),
    );
  suspect(c, id);
  a.accusedSuspects.push(id);
  const ok = id === c.solution.culprit;
  if (!ok && ++a.wrongAccusations < 3) return;
  a.status = ok ? "solved" : "failed";
  a.completedAt = now;
  a.timeTaken = Math.max(0, Math.floor((now - a.startedAt) / 1000));
  a.boardBonus = a.status === "solved" ? review(c, a.board).bonus : 0;
  const result = score(a);
  a.score = result.breakdown.final;
  a.stars = result.stars;
}
