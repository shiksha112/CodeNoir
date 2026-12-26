import { lintJava } from "./lintJava.js";
import { validateReplay } from "./validateReplay.js";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { inspect, answer, accuse } from "../services/gameRules.js";
import { correct } from "../services/validationService.js";
const dir = new URL("./cases/", import.meta.url);
const files = (await readdir(dir)).filter((f) => f.endsWith(".json"));
assert(files.length, "No cases");
for (const file of files) {
  const c = JSON.parse(await readFile(new URL(file, dir)));
  console.info("Checking", file);
  assert(
    Number.isInteger(c.actionPoints) && c.actionPoints > 0,
    "Invalid action point budget",
  );
  assert(Number.isInteger(c.contentVersion) && c.contentVersion > 0);
  validateReplay(c);
  if (c.isTutorial) {
    assert(
      c.caseId === "case-000" &&
        c.suspects.length === 3 &&
        c.actionPoints === 6 &&
        c.xpReward === 50 &&
        c.topic === "Tutorial" &&
        c.difficulty === "Rookie",
    );
    assert.deepEqual(
      c.clues.map((k) => k.type),
      ["predict_output", "find_bug", "alibi_check"],
    );
    for (const k of [...c.clues, c.replay])
      assert(k.code.split("\n").length <= 15);
  }
  const ids = c.suspects.map((p) => p.id);
  assert(
    new Set(ids).size === ids.length && ids.includes(c.solution.culprit),
    "Invalid culprit",
  );
  assert(
    c.isTutorial || c.clues.some((k) => k.isRedHerring),
    "Missing diversion",
  );
  const map = new Map(c.clues.map((k) => [k.id, k]));
  assert.equal(map.size, c.clues.length, "Duplicate clue");
  const paths = new Map();
  function shortest(k, stack = []) {
    assert(!stack.includes(k.id), "Cycle at " + k.id);
    if (paths.has(k.id)) return paths.get(k.id);
    const parents = c.clues.filter((p) => p.unlocks.includes(k.id));
    const prior = parents
      .map((p) => shortest(p, [...stack, k.id]))
      .sort((a, b) => a.cost - b.cost)[0];
    const path = {
      cost: (prior?.cost || 0) + k.cost,
      steps: [...(prior?.steps || []), k],
    };
    paths.set(k.id, path);
    return path;
  }
  for (const k of c.clues) {
    lintJava(k);
    assert(
      typeof k.isDecisive === "boolean" &&
        k.supports.every((id) => ids.includes(id) && !k.clears.includes(id)) &&
        k.clears.every((id) => ids.includes(id)),
    );
    if (k.type === "reconstruct") {
      assert(
        ["stack", "queue", "array"].includes(k.structure) &&
          k.prompt &&
          k.items.length >= 2 &&
          k.slotLabels.length === k.items.length,
      );
      assert(
        k.items.every(
          (i) => i.label && i.id && (!i.suspectId || ids.includes(i.suspectId)),
        ),
      );
    }
    if (k.type === "interrogation") {
      assert(ids.includes(k.suspectId) && k.intro && k.claims.length);
      for (const q of k.claims) {
        assert(
          q.text &&
            q.id &&
            typeof q.actual === "string" &&
            typeof q.claimedValue === "string",
        );
        assert.equal(q.actual === q.claimedValue, k.answer.verdicts[q.id]);
      }
    }
    assert(
      k.id &&
        Number.isInteger(k.cost) &&
        k.cost > 0 &&
        typeof k.hint === "string" &&
        k.hint.trim() &&
        typeof k.reveal === "string" &&
        k.reveal.trim(),
      "Missing fields " + k.id,
    );
    assert(
      k.unlocks.every((id) => map.has(id)),
      "Dangling unlock",
    );
    assert(
      typeof k.code === "string" &&
        k.code.trim() &&
        (["reconstruct", "interrogation"].includes(k.type) ||
          (Array.isArray(k.options) &&
            k.options.every((o) => typeof o === "string" && o.trim()))),
      "Invalid content " + k.id,
    );
    assert(correct(c, k, k.answer), "Invalid answer " + k.id);
    assert(shortest(k).cost <= c.actionPoints, "Unreachable " + k.id);
  }
  assert(
    [...paths.values()].some((p) => p.steps.length === 1),
    "No initial clue",
  );
  assert(
    c.clues.filter(
      (k) => k.isDecisive && k.supports.includes(c.solution.culprit),
    ).length >= 2,
  );
  const route = [...paths.values()]
    .filter((p) => {
      const k = p.steps.at(-1);
      return (
        k.type === "alibi_check" &&
        !k.isRedHerring &&
        k.answer.suspectId === c.solution.culprit
      );
    })
    .sort((a, b) => a.cost - b.cost)[0];
  assert(route && route.cost <= c.actionPoints, "No affordable decisive path");
  const a = {
    startedAt: new Date(),
    apRemaining: c.actionPoints,
    solvedClues: [],
    inspectedClues: [],
    accusedSuspects: [],
  };
  for (const k of route.steps) {
    inspect(c, a, k);
    assert(answer(c, a, k, k.answer));
  }
  accuse(c, a, c.solution.culprit);
  assert.equal(a.status, "solved");
  console.info("Solved with", route.cost, "AP");
}
