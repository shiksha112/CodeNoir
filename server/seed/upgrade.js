import { readFile } from "node:fs/promises";
import connect from "../config/db.js";
import Case from "../models/Case.js";
import "./lintCases.js";
const db = await connect();
try {
  for (const id of [
    "case-000",
    "case-001",
    "case-002",
    "case-003",
    "case-004",
    "case-005",
    "case-006",
    "case-007",
  ]) {
    const source = JSON.parse(
      await readFile(new URL("./cases/" + id + ".json", import.meta.url)),
    );
    const prior = await Case.findOne({ caseId: id }).lean();
    if (!prior) await Case.create(source);
    else if (
      (prior.contentVersion ?? 0) < source.contentVersion &&
      prior.title === source.title &&
      prior.clues[0]?.language === "javascript"
    ) {
      const { clues, concept, suspects, contentVersion, replay } = source;
      await Case.updateOne(
        { _id: prior._id, contentVersion: prior.contentVersion ?? null },
        {
          $set: { clues, concept, suspects, contentVersion, replay },
          $unset: { trace: 1 },
        },
        { runValidators: true, strict: false },
      );
    }
    if (
      prior?.title === source.title &&
      prior.contentVersion === source.contentVersion &&
      prior.solution.culprit === source.solution.culprit &&
      prior.clues.length === source.clues.length &&
      prior.clues.every(
        (k, i) =>
          k.id === source.clues[i].id && k.reveal === source.clues[i].reveal,
      )
    ) {
      const fields = {};
      source.clues.forEach((k, i) => {
        for (const key of ["supports", "clears", "isDecisive"])
          fields["clues." + i + "." + key] = k[key];
      });
      await Case.updateOne(
        { _id: prior._id, contentVersion: source.contentVersion },
        { $set: fields },
      );
    }
    const current = await Case.findOne({ caseId: id }).lean();
    console.info(id, current.concept?.name || "Custom case left unchanged");
  }
} finally {
  await db.disconnect();
}
