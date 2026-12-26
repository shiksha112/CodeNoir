import { getDailyKey } from "../utils/calendar.js";
import { state, conflict, evidence } from "./gameRules.js";
import { score } from "./scoringService.js";
import { suspect } from "./validationService.js";
export const meta = ({ id, title, type, cost }) => ({ id, title, type, cost });
export function view(c, a) {
  const {
    status,
    apRemaining,
    hintsUsed,
    wrongClueAnswers,
    wrongAccusations,
    startedAt,
  } = a;
  return {
    evidence: evidence(c, a),
    attemptId: a._id,
    mode: a.mode,
    dailyDateKey: a.dailyDateKey,
    status,
    apRemaining,
    actionPoints: c.actionPoints,
    hintsUsed,
    wrongClueAnswers,
    wrongAccusations,
    accusationsLeft: 3 - wrongAccusations,
    startedAt,
    clues: c.clues.map((k) => ({ ...meta(k), state: state(c, a, k.id) })),
    findings: a.solvedClues.map((id) => ({
      id,
      text: c.clues.find((k) => k.id === id).reveal,
    })),
  };
}
import { createHash } from "node:crypto";
import { blank, review } from "./boardService.js";
function shuffle(k, attemptId) {
  const seed = createHash("sha256")
    .update(String(attemptId) + k.id)
    .digest("hex");
  const items = k.items.map(({ id, label, suspectId }) => ({
    id,
    label,
    suspectId,
  }));
  for (let i = items.length - 1; i > 0; i--) {
    const j =
      createHash("sha256")
        .update(seed + i)
        .digest()
        .readUInt32BE() %
      (i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  if (items.every((v, i) => v.id === k.answer.order[i]))
    items.push(items.shift());
  return items;
}
export function playable(c, k, attemptId) {
  const { code, language, question, options } = k;
  return {
    ...meta(k),
    ...(k.type === "reconstruct"
      ? {
          prompt: k.prompt,
          structure: k.structure,
          slotLabels: k.slotLabels,
          items: shuffle(k, attemptId),
        }
      : {}),
    ...(k.type === "interrogation"
      ? {
          intro: k.intro,
          suspectId: k.suspectId,
          claims: k.claims.map(({ id, text }) => ({ id, text })),
        }
      : {}),
    code,
    language,
    question,
    options,
    ...(k.type === "alibi_check"
      ? {
          statements: c.suspects.map(({ id, statement }) => ({
            id,
            statement,
          })),
        }
      : {}),
  };
}
function answerText(c, { type, answer, options, items, claims }) {
  if (type === "reconstruct")
    return answer.order
      .map((id) => items.find((i) => i.id === id).label)
      .join(" > ");
  if (type === "interrogation")
    return claims
      .map(
        (q) =>
          q.text +
          " (" +
          (answer.verdicts[q.id] ? "Truth" : "Lie") +
          ", actual " +
          q.actual +
          ")",
      )
      .join(" ");
  if (type === "alibi_check") return suspect(c, answer.suspectId).name;
  if (type === "find_bug")
    return "Line " + answer.line + " · " + options[answer.fixIndex];
  return options[answer.optionIndex];
}
export function reenactment({
  replay: { language, code, steps, static: fixed, algorithm, finalState },
  suspects,
  concept,
  title,
}) {
  return {
    replay: {
      language,
      code,
      steps,
      ...(fixed ? { static: fixed, algorithm, finalState } : {}),
    },
    suspects: suspects.map(({ id, name, avatarSeed }) => ({
      id,
      name,
      avatarSeed,
    })),
    concept,
    title,
  };
}
export function verdict(c, a) {
  if (!["solved", "failed"].includes(a.status))
    throw conflict("Unfinished case");
  const { id, name } = suspect(c, c.solution.culprit);
  return {
    attemptId: a._id,
    outcome: a.status,
    board: a.board ?? blank(),
    boardReview: {
      ...review(c, a.board),
      bonus: a.boardBonus || 0,
      ...(a.status === "failed"
        ? { summary: "The case went cold before the strings paid off." }
        : {}),
    },
    mode: a.mode,
    newBadges: a.newBadges || [],
    dailyDateKey: a.dailyDateKey,
    countsForLeaderboard: !!a.countsForLeaderboard,
    dailyBonus: a.dailyBonus || 0,
    dailyReason: a.guestPlay
      ? "Guest solves are unranked."
      : a.mode === "daily" && !a.countsForLeaderboard
        ? a.status === "failed"
          ? "Case failed."
          : getDailyKey(a.completedAt) !== a.dailyDateKey
            ? "Finished after the reset."
            : "A solve already counted today."
        : undefined,
    culprit: { id, name },
    solution: { reasoning: c.solution.reasoning },
    breakdown: score(a).breakdown,
    stars: a.stars,
    timeTaken: a.timeTaken,
    xpAwarded: a.xpAwarded,
    ...a.rankInfo,
    recap: c.clues.map((k) => ({
      id: k.id,
      title: k.title,
      answerText: answerText(c, k),
      reveal: k.reveal,
      isRedHerring: k.isRedHerring,
    })),
    ...reenactment(c),
    concept: c.concept,
  };
}
import { locked, ranks, thresholds } from "./rankService.js";
// Explicit allowlists keep new puzzle fields private by default.
export function summary(
  {
    caseId,
    title,
    difficulty,
    topic,
    tagline,
    order,
    xpReward,
    clues,
    actionPoints,
    isTutorial,
    unlockRank,
  },
  rank,
) {
  return {
    caseId,
    title,
    difficulty,
    topic,
    tagline,
    order,
    xpReward,
    clueCount: clues.length,
    actionPoints,
    isTutorial: !!isTutorial,
    unlockRank,
    unlockXP: thresholds[ranks.indexOf(unlockRank)],
    locked: locked(rank, unlockRank),
  };
}
export function briefing(c, rank) {
  return {
    ...summary(c, rank),
    story: c.story,
    setting: c.setting,
    suspects: c.suspects.map(({ id, name, role, avatarSeed }) => ({
      id,
      name,
      role,
      avatarSeed,
    })),
    clues: c.clues.map(({ id, type, title, cost }) => ({
      id,
      type,
      title,
      cost,
    })),
  };
}
