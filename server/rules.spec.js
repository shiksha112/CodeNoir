import { test, expect } from "@jest/globals";
import { score, reward } from "./services/scoringService.js";
import { progression } from "./services/rankService.js";
import { streak } from "./services/streakService.js";
import { correct } from "./services/validationService.js";
import { readFileSync } from "node:fs";
const c = JSON.parse(readFileSync("seed/cases/case-001.json"));
test.each([
  [{}, 1200, 3],
  [{ timeTaken: 3 }, 1199, 3],
  [{ timeTaken: 9 }, 1197, 3],
  [{ timeTaken: 600 }, 1000, 3],
  [{ timeTaken: 700, wrongAccusations: 1 }, 850, 3],
  [{ timeTaken: 600, wrongClueAnswers: 4 }, 600, 2],
  [{ timeTaken: 600, wrongClueAnswers: 5 }, 500, 1],
  [{ wrongClueAnswers: 25 }, 0, 1],
  [{ hintsUsed: ["a"], apRemaining: 3 }, 1200, 3],
  [{ status: "failed", wrongAccusations: 3 }, 750, 0],
])("score %j", (input, final, stars) => {
  const s = score({ status: "solved", ...input });
  expect(s.stars).toBe(stars);
  expect(s.breakdown.final).toBe(final);
});
test.each([
  [0, "Rookie"],
  [299, "Rookie"],
  [300, "Detective"],
  [800, "Inspector"],
  [1500, "Chief"],
])("rank %i", (xp, rank) => expect(progression(0, xp).rankAfter).toBe(rank));
test("xp and days", () => {
  expect([0, 1, 2, 3].map((n) => reward(200, n))).toEqual([0, 67, 133, 200]);
  expect(
    [0, 1, 2].map((d) =>
      streak({ streak: 3, lastActiveDate: new Date(0) }, d * 86400000),
    ),
  ).toEqual([3, 4, 1]);
});
test.each(c.clues)("$type validates $id", (k) => {
  expect(correct(c, k, k.answer)).toBe(true);
  const wrong = {
    predict_output: { optionIndex: 0 },
    find_bug: { line: 2, fixIndex: 1 },
    alibi_check: { suspectId: "Milo" },
  };
  expect(correct(c, k, wrong[k.type])).toBe(false);
  for (const body of [{}, { ...k.answer, extra: true }, null])
    expect(() => correct(c, k, body)).toThrow();
});
