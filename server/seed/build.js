import { readFile, writeFile, readdir } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import { validateReplay } from "./validateReplay.js";
export function checkFresh(actual, generated) {
  if (!isDeepStrictEqual(actual, generated))
    throw Error("Stale seed " + generated.caseId + ". Run npm run seed:build.");
}
export async function build(check) {
  const dir = new URL("./builders/", import.meta.url);
  for (const name of (await readdir(dir))
    .filter((s) => s.endsWith(".builder.js"))
    .sort()) {
    const row = (await import(new URL(name, dir))).default();
    validateReplay(row);
    const dest = new URL("./cases/" + row.caseId + ".json", import.meta.url);
    if (check) checkFresh(JSON.parse(await readFile(dest)), row);
    else await writeFile(dest, JSON.stringify(row, null, 2) + "\n");
    console.info(
      check ? "Checked" : "Generated",
      row.caseId,
      row.replay.steps.length,
      "steps",
    );
  }
}
