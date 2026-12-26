export const ranks = ["Rookie", "Detective", "Inspector", "Chief"];
export const thresholds = [0, 300, 800, 1500];
export function progression(before, after) {
  const index = (x) => thresholds.findLastIndex((t) => x >= t);
  const i = index(after);
  return {
    rankBefore: ranks[index(before)],
    rankAfter: ranks[i],
    rankedUp: i > index(before),
    xpToNext: (thresholds[i + 1] ?? after) - after,
    xpBefore: before,
    xpAfter: after,
  };
}
export function locked(rank, required) {
  return (
    !ranks.includes(required) || ranks.indexOf(rank) < ranks.indexOf(required)
  );
}
