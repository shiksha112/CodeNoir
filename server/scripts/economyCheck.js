import { readFileSync, readdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { ranks, thresholds } from "../services/rankService.js";
export function seeds() {
  const dir = new URL("../seed/cases/", import.meta.url);
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(new URL(f, dir))));
}
export function audit(files) {
  let xp = 0;
  return ranks.map((rank, i) => {
    const group = files
      .filter((f) => f.isPublished && !f.isTutorial && f.unlockRank === rank)
      .sort((a, b) => a.xpReward - b.xpReward);
    if (!group.length || !(xp >= thresholds[i]))
      throw Error("Cannot reach " + rank + " files with " + xp + " XP");
    const route = group.slice(0, Math.ceil(0.8 * group.length));
    const sum = (rows, stars) =>
      rows.reduce(
        (total, f) => total + Math.round((f.xpReward * stars) / 3),
        0,
      );
    xp += sum(route, 2);
    return {
      rank,
      available: sum(group, 3),
      twoStars: sum(group, 2),
      solved: route.length,
      routeXP: xp,
      route: route.map((f) => f.caseId).join(" "),
    };
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.table(audit(seeds()));
