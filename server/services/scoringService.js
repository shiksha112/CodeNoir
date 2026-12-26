export const trainingXP = 50;
export function score({
  wrongClueAnswers = 0,
  wrongAccusations = 0,
  hintsUsed = [],
  apRemaining = 0,
  timeTaken = 0,
  status,
  isTutorial = false,
  boardBonus = 0,
}) {
  const parts = {
    base: 1000,
    boardBonus: status === "solved" ? boardBonus : 0,
    cluePenalties: -100 * wrongClueAnswers || 0,
    accusationPenalties: -150 * wrongAccusations || 0,
    hintPenalties: isTutorial ? 0 : -75 * hintsUsed.length || 0,
    apBonus: 25 * apRemaining,
    timeBonus: isTutorial
      ? 0
      : Math.max(0, 200 - Math.floor(Math.max(0, timeTaken) / 3)),
  };
  const final = Math.max(
    0,
    Object.values(parts).reduce((a, b) => a + b, 0),
  );
  return {
    breakdown: { ...parts, final },
    stars: status !== "solved" ? 0 : final >= 850 ? 3 : final >= 600 ? 2 : 1,
  };
}
export const reward = (xp, stars) =>
  stars ? Math.max(Math.ceil(xp / 4), Math.round((xp * stars) / 3)) : 0;
