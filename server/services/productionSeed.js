import { createHash } from "node:crypto";
import Case from "../models/Case.js";
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .filter(
          (k) =>
            !["_id", "__v", "contentHash", "contentVersion"].includes(k) &&
            value[k] !== undefined,
        )
        .map((k) => [k, canonical(value[k])]),
    );
  return value;
}
const stable = (x) => JSON.stringify(canonical(x));
export function contentHash({
  actionPoints,

  unlockRank,
  isTutorial,
  suspects,
  clues,
  solution,
}) {
  const evidence = clues.map((k) => ({ ...k, title: undefined }));
  const people = suspects.map(({ id, statement }) => ({ id, statement }));
  return createHash("sha256")
    .update(
      stable({
        actionPoints,

        unlockRank,
        isTutorial,
        people,
        evidence,
        culprit: solution.culprit,
      }),
    )
    .digest("hex");
}
export async function upsertCase(source) {
  const doc = new Case(source);
  await doc.validate();
  const row = canonical(doc.toObject()),
    prior = await Case.findOne({ caseId: row.caseId }).lean();
  const hash = contentHash(row);
  if (prior && stable(prior) === stable(row)) return "unchanged";
  const contentVersion = prior
    ? (prior.contentVersion || 1) + Number(contentHash(prior) !== hash)
    : source.contentVersion;
  const result = await Case.replaceOne(
    {
      caseId: row.caseId,
      ...(prior ? { contentVersion: prior.contentVersion } : {}),
    },
    { ...row, contentHash: hash, contentVersion },
    { upsert: !prior, runValidators: true },
  );
  if (prior && !result.matchedCount)
    throw Error("Concurrent seed change. Retry.");
  return prior ? "updated" : "created";
}
