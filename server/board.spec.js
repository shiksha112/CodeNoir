import { test, expect } from "@jest/globals";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { review, validateBoard } from "./services/boardService.js";
import { accuse } from "./services/gameRules.js";
import { correct } from "./services/validationService.js";
import { score } from "./services/scoringService.js";
const c = JSON.parse(readFileSync("seed/cases/case-007.json"));
const nodes = ["Arlo", "c1", "c3", "c2"].map((refId, i) => ({
  kind: i ? "finding" : "suspect",
  refId,
  x: 0,
  y: 3000,
  id: randomUUID(),
}));
const link = (i, kind = "suspects") => ({
  id: randomUUID(),
  from: nodes[i].id,
  to: nodes[0].id,
  kind,
});
const board = { rev: 0, nodes, links: [link(1), link(2), link(3)] };
const a = { solvedClues: ["c1", "c2", "c3"] };
test("review counts different findings, flags diversions and respects exclusions", () => {
  expect(validateBoard(c, a, board)).toEqual(board);
  expect(review(c, board)).toMatchObject({
    bonus: 50,
    redHerringLinks: [board.links[2]],
  });
  expect(
    review(c, { nodes, links: [...board.links, link(2, "clears")] }),
  ).toMatchObject({ bonus: 0, clearedCulprit: true });
  expect(
    review(c, {
      nodes,
      links: [link(1), { ...link(1), from: nodes[0].id, to: nodes[1].id }],
    }).bonus,
  ).toBe(0);
  const failed = {
    ...a,
    board,
    startedAt: new Date(),
    wrongAccusations: 2,
    accusedSuspects: [],
  };
  accuse(c, failed, "Lin");
  expect(failed.boardBonus).toBe(0);
  expect(score({ ...failed, boardBonus: 50 }).breakdown.boardBonus).toBe(0);
});
test("rejects invalid references, duplicate pins and strings, loops and out of range coordinates", () => {
  for (const changes of [
    { nodes: [...nodes, { ...nodes[0], id: randomUUID() }] },
    { nodes: [...nodes, { ...nodes[0], refId: "unknown" }] },
    { nodes: nodes.map((n) => ({ ...n, x: -1 })) },
    { links: [link(1), link(1)] },
    { links: [link(0)] },
    { links: [{ ...link(2), from: randomUUID() }] },
    { links: [{ ...link(2), label: "a".repeat(41) }] },
    {
      nodes: [
        ...nodes,
        { id: randomUUID(), kind: "note", x: 1, y: 1, text: "<i></i>" },
      ],
    },
  ])
    expect(() => validateBoard(c, a, { ...board, ...changes })).toThrow();
  expect(() =>
    validateBoard({ ...c, clues: c.clues.slice(1) }, a, board),
  ).toThrow();
});
test("both answer types require exactly the known ids", () => {
  const [r, , q] = c.clues;
  for (const order of [
    [],
    [...r.answer.order, "x"],
    ["bad", ...r.answer.order.slice(1)],
  ])
    expect(() => correct(c, r, { order })).toThrow();
  for (const verdicts of [
    {},
    { ...q.answer.verdicts, c1: "false" },
    { ...q.answer.verdicts, extra: false },
  ])
    expect(() => correct(c, q, { verdicts })).toThrow();
});
