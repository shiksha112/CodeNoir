import { test, expect } from "@jest/globals";
import { seeds } from "./scripts/economyCheck.js";
import { inspect, answer, accuse, evidence } from "./services/gameRules.js";
import { score } from "./services/scoringService.js";

const files = seeds();
const fresh = (c) => ({
  apRemaining: c.actionPoints,
  inspectedClues: [],
  solvedClues: [],
  hintsUsed: [],
  wrongClueAnswers: 0,
  wrongAccusations: 0,
  accusedSuspects: [],
  startedAt: new Date(0),
  status: "in_progress",
});
for (const c of files)
  test(c.caseId + " can qualify after mistakes without exhausting AP", () => {
    const a = fresh(c);
    if (c.isTutorial) {
      accuse(c, a, c.solution.culprit);
      expect(a.status).toBe("solved");
      return;
    }
    // Even spending AP on every distraction leaves enough for the full file.
    expect(c.clues.reduce((s, k) => s + k.cost, 0)).toBeLessThanOrEqual(
      c.actionPoints,
    );
    const first = c.clues[0];
    inspect(c, a, first);
    const wrong =
      first.type === "reconstruct"
        ? { order: [...first.answer.order].reverse() }
        : {
            optionIndex: (first.answer.optionIndex + 1) % first.options.length,
          };
    for (let i = 0; i < 2; i++) expect(answer(c, a, first, wrong)).toBe(false);
    expect(evidence(c, a).solved).toBe(0);
    expect(a.apRemaining).toBe(c.actionPoints - first.cost);
    for (const k of [first, c.clues[2]]) {
      inspect(c, a, k);
      expect(answer(c, a, k, k.answer)).toBe(true);
    }
    expect(c.actionPoints - a.apRemaining).toBe(2);
    expect(evidence(c, a).eligible).toBe(true);
    accuse(c, a, c.solution.culprit, new Date(30000));
    expect(a.status).toBe("solved");
    expect(a.score).toBe(1000 - 200 + 25 * (c.actionPoints - 2) + 190);
    expect(a.stars).toBe(score(a).stars);
    const detour = fresh(c);
    for (const k of [c.clues[1], first, ...c.clues.slice(2)]) {
      inspect(c, detour, k);
      expect(answer(c, detour, k, k.answer)).toBe(true);
    }
    expect(evidence(c, detour).eligible).toBe(true);
  });
test("only distinct case solves qualify and unreachable decisive clues do not block", () => {
  const c = structuredClone(files[1]),
    a = fresh(c);
  a.solvedClues = ["c1", "c1", "unknown"];
  expect(evidence(c, a).solved).toBe(1);
  a.solvedClues.push("c2");
  expect(evidence(c, a)).toMatchObject({
    eligible: false,
    needsDecisive: true,
  });
  c.actionPoints = 2;
  c.clues[2].cost = 2;
  expect(evidence(c, a)).toMatchObject({
    eligible: true,
    needsDecisive: false,
  });
});
