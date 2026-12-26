import { parseArgs } from "node:util";
import mongoose from "mongoose";
import env from "../config/env.js";
import { revalidate } from "../services/dailyService.js";

const {
  values: { apply },
} = parseArgs({ options: { apply: { type: "boolean", default: false } } });
await mongoose.connect(env.MONGO_URI, { autoCreate: false, autoIndex: false });
try {
  const rows = await revalidate({ apply });
  console.info(
    apply ? "APPLIED" : "DRY RUN",
    rows.filter((r) => r.newCase).length,
    "changes",
  );
  if (rows.length) console.table(rows);
} finally {
  await mongoose.disconnect();
}
