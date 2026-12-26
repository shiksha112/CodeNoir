import { test, expect } from "@jest/globals";
import { readFileSync } from "node:fs";
import { validateReplay } from "./seed/validateReplay.js";
const read = () => JSON.parse(readFileSync("seed/cases/case-001.json"));
test("valid replay", () => validateReplay(read()));
test.each([
  ["push", (s) => s[2].structures[0].items.reverse()],
  ["pop", (s) => s[5].structures[0].items.shift()],
  ["line", (s) => (s[2].line = 99)],
  ["output", (s) => (s[7].output = "")],
  ["suspect", (s) => (s[1].structures[0].items[0].suspectId = "missing")],
])("reject broken %s", (_, change) => {
  const c = read();
  change(c.replay.steps);
  expect(() => validateReplay(c)).toThrow();
});
