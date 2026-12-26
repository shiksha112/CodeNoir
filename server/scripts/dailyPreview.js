import { parseArgs } from "node:util";
import connect from "../config/db.js";
import { schedule } from "../services/dailyService.js";

const { values } = parseArgs({
  options: {
    days: { type: "string", default: "14" },
    override: { type: "string" },
  },
});
const days = Number(values.days);
let override;
if (values.override !== undefined) {
  const parts = values.override.split("=");
  if (parts.length !== 2 || !parts[1])
    throw Error("Use --override YYYY-MM-DD=case-009");
  override = { dateKey: parts[0], caseId: parts[1] };
}
const db = await connect();
try {
  const rows = await schedule({ days, override });
  console.table(
    rows.map(({ dateKey, caseId, case: file, _id }) => ({
      IST: dateKey,
      caseId,
      difficulty: file?.difficulty,
      title: file?.title ?? "Unavailable",
      status:
        override?.dateKey === dateKey
          ? "overridden"
          : _id
            ? "stored"
            : "forecast",
    })),
  );
} finally {
  await db.disconnect();
}
