import { revalidate } from "../services/dailyService.js";
import "./lintCases.js";
import { readdir, readFile } from "node:fs/promises";
import connect from "../config/db.js";
import { upsertCase } from "../services/productionSeed.js";
const db = await connect();
try {
  const dir = new URL("./cases/", import.meta.url),
    counts = { created: 0, updated: 0, unchanged: 0 };
  for (const f of await readdir(dir))
    if (f.endsWith(".json"))
      counts[await upsertCase(JSON.parse(await readFile(new URL(f, dir))))]++;
  console.table([counts]);
  const apply = process.argv.includes("--apply");
  const rows = await revalidate({ apply });
  if (rows.length) {
    console.info(apply ? "Applied daily changes" : "Daily dry run");
    console.table(rows);
  }
} finally {
  await db.disconnect();
}
