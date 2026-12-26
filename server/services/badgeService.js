import { ranks } from "./rankService.js";
import { topicKey } from "./badgeCatalog.js";
import { score } from "./scoringService.js";
export function evaluate(
  user,
  a,
  { cases = [], failed = false, dailies = 0, perfect = 0 } = {},
) {
  if (a.status !== "solved") return [];
  cases = cases.filter((c) => !c.isTutorial && c.isPublished !== false);
  const complete =
    !a.isTutorial &&
    cases.length > 0 &&
    cases.every((c) => user.solvedCases.includes(c.caseId));
  const tests = {
    complete_casebook: complete,
    perfect_casebook:
      complete &&
      cases.every((c) =>
        user.caseStats.some((s) => s.caseId === c.caseId && s.bestStars === 3),
      ),
    trainee: !!a.isTutorial,
    first_case: !a.isTutorial,
    strings: a.boardBonus === 50,
    sequence: a.typeStats?.reconstruct?.correct > 0,
    witness: a.typeStats?.interrogation?.correct > 0,
    no_hints: a.hintsUsed.length === 0,
    flawless: a.stars === 3 && !a.wrongClueAnswers && !a.wrongAccusations,
    speed_demon: score(a).breakdown.timeBonus >= 150,
    frugal: a.apRemaining >= 3,
    comeback: failed,
    daily_devotee: dailies >= 5,
    perfectionist: perfect >= 5,
    case_closer_10:
      !a.isTutorial &&
      new Set(user.solvedCases.filter((id) => id !== "case-000")).size >= 10,
  };
  for (const n of [3, 7, 30]) tests["streak_" + n] = user.streak >= n;
  for (const r of ranks.slice(1))
    tests["rank_" + r.toLowerCase()] =
      ranks.indexOf(user.rank) >= ranks.indexOf(r);
  if (!a.isTutorial)
    for (const topic of new Set(cases.map((c) => c.topic)))
      tests[topicKey(topic)] = cases
        .filter((c) => c.topic === topic)
        .every((c) =>
          user.caseStats.some((s) => s.caseId === c.caseId && s.bestStars >= 2),
        );
  return Object.keys(tests).filter(
    (key) => tests[key] && !user.badges.some((b) => b.key === key),
  );
}
