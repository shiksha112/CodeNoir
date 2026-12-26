import { readdir, readFile } from "node:fs/promises";
import connect from "../config/db.js";
import Case from "../models/Case.js";
if (process.env.NODE_ENV === "production" && !process.argv.includes("--force"))
  throw Error("Production reset refused. Use npm run seed:prod.");
const dir = new URL("./cases/", import.meta.url);
const files = (await readdir(dir)).filter((f) => f.endsWith(".json"));
const rows = await Promise.all(
  files.map(async (f) => JSON.parse(await readFile(new URL(f, dir), "utf8"))),
);
if (!rows.length || new Set(rows.map((c) => c.caseId)).size !== rows.length)
  throw Error("Empty or duplicate cases");
await Promise.all(rows.map((c) => new Case(c).validate()));
const db = await connect();
try {
  await Case.deleteMany({});
  await Case.insertMany(rows);
  console.info("Loaded", rows.length, "cases");
} finally {
  await db.disconnect();
}
