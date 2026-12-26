import { test, expect } from "@jest/globals";
import { evaluate } from "./services/badgeService.js";
import { validateReplay } from "./seed/validateReplay.js";
import { readFileSync } from "node:fs";
const base = {
  rank: "Rookie",
  streak: 1,
  badges: [],
  caseStats: [],
  solvedCases: [],
};
const attempt = {
  status: "solved",
  hintsUsed: ["a"],
  stars: 2,
  apRemaining: 1,
  timeTaken: 500,
  wrongAccusations: 0,
  wrongClueAnswers: 0,
};
const cases = [{ caseId: "a", topic: "Array" }];
const solvedCases = Array.from({ length: 10 }, (_, i) => String(i));
const rows = [
  ["first_case", {}, { a: { status: "failed" } }],
  ["no_hints", { a: { hintsUsed: [] } }, {}],
  ["flawless", { a: { stars: 3 } }, { a: { stars: 3, wrongClueAnswers: 1 } }],
  ["speed_demon", { a: { timeTaken: 152 } }, { a: { timeTaken: 153 } }],
  ["frugal", { a: { apRemaining: 3 } }, { a: { apRemaining: 2 } }],
  ["comeback", { s: { failed: true } }, {}],
  [
    "topic_master_array",
    { u: { caseStats: [{ caseId: "a", bestStars: 2 }] }, s: { cases } },
    { u: { caseStats: [{ caseId: "a", bestStars: 1 }] }, s: { cases } },
  ],
  ...[3, 7, 30].map((n) => [
    "streak_" + n,
    { u: { streak: n } },
    { u: { streak: n - 1 } },
  ]),
  ["daily_devotee", { s: { dailies: 5 } }, { s: { dailies: 4 } }],
  ...["Detective", "Inspector", "Chief"].map((rank, i) => [
    "rank_" + rank.toLowerCase(),
    { u: { rank } },
    { u: { rank: ["Rookie", "Detective", "Inspector"][i] } },
  ]),
  ["perfectionist", { s: { perfect: 5 } }, { s: { perfect: 4 } }],
  [
    "case_closer_10",
    { u: { solvedCases } },
    { u: { solvedCases: solvedCases.slice(1) } },
  ],
];
test.each(rows)("%s boundary and duplicate suppression", (key, yes, no) => {
  const check = ({ u, a, s }, badges = []) =>
    evaluate({ ...base, ...u, badges }, { ...attempt, ...a }, s);
  expect(check(yes)).toContain(key);
  expect(check(no)).not.toContain(key);
  expect(check(yes, [{ key }])).not.toContain(key);
});
test.each(["put", "get", "remove"])(
  "map %s checks only highlighted key",
  (event) => {
    const c = JSON.parse(readFileSync("seed/cases/case-005.json"));
    validateReplay(c);
    const s = c.replay.steps.find((s) => s.event === event);
    s.structures[0].items.push({ key: 900, value: "fake" });
    expect(() => validateReplay(c)).toThrow();
  },
);
