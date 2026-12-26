import { test, expect } from "@jest/globals";
import { audit, seeds } from "./scripts/economyCheck.js";
import { ranks } from "./services/rankService.js";
import { choose } from "./services/dailyService.js";
import { validateReplay } from "./seed/validateReplay.js";
import { checkFresh } from "./seed/build.js";
import Recorder from "./seed/recorder/ReplayRecorder.js";
import { catalog } from "./services/badgeCatalog.js";
import { evaluate } from "./services/badgeService.js";
const files = seeds(),
  book = files.filter((f) => !f.isTutorial && f.isPublished);
test("real ranks and missing or underfunded ranks", () => {
  expect(book).toHaveLength(10);
  // Skipping the highest-paying Rookie file must still unlock Inspector.
  expect(audit(files)[1].routeXP).toBeGreaterThanOrEqual(800);
  expect(() =>
    audit(files.map((f) => (f.order === 5 ? { ...f, xpReward: 280 } : f))),
  ).toThrow(/Inspector/);
  expect(audit(files)[2].routeXP).toBeGreaterThanOrEqual(1500);
  expect(() => audit(book.filter((f) => f.unlockRank !== "Chief"))).toThrow(
    /Chief/,
  );
  expect(() => audit(book.map((f) => ({ ...f, xpReward: 1 })))).toThrow(
    /Detective/,
  );
});
test("60 editions use closest fresh difficulty", () => {
  const last = [];
  for (let day = 1; day <= 60; day++) {
    const date = new Date(Date.UTC(2026, 0, day)),
      target = [null, 0, 0, 1, 1, 2, 3][date.getUTCDay()];
    const fresh = book.filter((f) => !last.includes(f.caseId));
    const id = choose(date.toISOString().slice(0, 10), files, last);
    const distance = (f) =>
      target === null ? 0 : Math.abs(ranks.indexOf(f.difficulty) - target);
    expect(fresh.map((f) => f.caseId)).toContain(id);
    expect(distance(fresh.find((f) => f.caseId === id))).toBe(
      Math.min(...fresh.map(distance)),
    );
    last.unshift(id);
    last.splice(3);
  }
});
test("casebook awards follow published files and are idempotent", () => {
  const keys = [
    "complete_casebook",
    "perfect_casebook",
    "topic_master_Tree",
    "topic_master_Graph",
    "topic_master_DP",
  ];
  const user = {
    solvedCases: book.map((f) => f.caseId),
    badges: [],
    caseStats: book.map((f) => ({ caseId: f.caseId, bestStars: 3 })),
  };
  const a = {
    status: "solved",
    stars: 3,
    hintsUsed: [],
    apRemaining: 1,
    timeTaken: 44,
    wrongAccusations: 0,
    wrongClueAnswers: 0,
  };
  expect(
    catalog(book)
      .filter((b) => b.hint)
      .map((b) => b.key),
  ).toEqual(expect.arrayContaining(keys));
  expect(evaluate(user, a, { cases: files })).toEqual(
    expect.arrayContaining(keys),
  );
  expect(
    evaluate(user, a, { cases: [...files, { caseId: "more", topic: "Tree" }] }),
  ).not.toContain("complete_casebook");
  user.badges = keys.map((key) => ({ key }));
  expect(
    evaluate(user, a, { cases: files }).filter((k) => keys.includes(k)),
  ).toEqual([]);
});
test("recorder guards operations and isolates snapshots", () => {
  const r = new Recorder({ code: "x" }),
    stack = r.declareStack("S"),
    dp = r.declareDP("D", { rowLabels: ["0", "1"], colLabels: ["0", "1"] });
  expect(() => stack.pop()).toThrow(/Empty/);
  expect(() => r.step({ line: 2 })).toThrow(/outside/);
  r.step({ line: 1 }, () => {
    stack.push("x");
    dp.fill(1, 1, 1, { deps: [] });
    r.print("first");
  });
  expect(() => dp.fill(1, 1, 1, { deps: [] })).toThrow(/repeated/);
  r.step({ line: 1 }, () => {
    stack.pop();
    r.print("second");
  });
  expect(() => r.steps[0].structures.pop()).toThrow();
  const snapshot = r.build();
  expect(snapshot.steps[0].structures[0].items).toHaveLength(1);
  expect(snapshot.steps[1].output).toBe("first\nsecond");
  snapshot.steps.pop();
  expect(r.steps).toHaveLength(2);
});
for (const f of book.slice(-3))
  test(f.caseId + " validates and detects drift", async () => {
    const generated = (
      await import("./seed/builders/" + f.caseId + ".builder.js")
    ).default();
    const row = JSON.parse(JSON.stringify(generated));
    validateReplay(row);
    checkFresh(f, row);
    expect(() => checkFresh({ ...f, title: "stale" }, row)).toThrow(/Stale/);
  });
const negatives = [
  [9, "final visit order", (r) => (r.steps.at(-1).vars.order = "A,C,B")],
  [8, "shape changes", (r) => (r.steps[1].event = "visit")],
  [
    8,
    "insertion parent",
    (_, s) => (s(3).highlight.nodeId = s(3).pointers.curr),
  ],
  [8, "tree suspect", (_, s) => (s(1).nodes[0].suspectId = "ghost")],
  [9, "static", (_, s) => (s(1).edges = [])],
  [
    9,
    "Multiple visiting",
    (_, s) => {
      s(6).nodeState.A = "visiting";
      s(5).nodeState.A = "visiting";
    },
  ],
  [9, "graph path", (_, s) => (s(-1).path = ["A", "H"])],
  [10, "base cells", (_, s) => (s(0).cells[0][0] = 1)],
  [10, "Fill without", (r) => (r.steps.at(-1).event = "fill")],
  [10, "before table", (_, s) => (s(1).backtrack = [[4, 7]])],
  [10, "Unknown recurrence", (r) => (r.static.dp.table.recurrence = "invalid")],
  [10, "dependencies", (_, s) => (s(1).highlight.deps = [[0, 0]])],
  [
    8,
    "BST invariant",
    (_, s) => {
      s(1).nodes[0].value = 0.5;
    },
  ],
  [8, "removed", (_, s) => s(-1).nodes.pop()],
  [8, "moved", (_, s) => (s(-1).nodes[0].left = null)],
  [8, "append", (_, s) => s(-1).visited.pop()],
  [8, "traversal", (_, s) => s(-1).visited.push(s(-1).root)],
  [8, "Canonical", (r) => (r.finalState = "bad")],
  [9, "coordinate", (r) => (r.static.graphs.map.nodes[0].x = 1)],
  [
    9,
    "overlap",
    (r) => Object.assign(r.static.graphs.map.nodes[0], { x: 22, y: 30 }),
  ],
  [9, "suspect", (r) => (r.static.graphs.map.nodes[0].suspectId = "missing")],
  [9, "endpoint", (r) => (r.static.graphs.map.edges[0].from = "missing")],
  [9, "backwards", (_, s) => (s(-1).nodeState.A = "visiting")],
  [9, "frontier", (_, s) => (s(1).nodeState.A = "unvisited")],
  [9, "BFS order", (r) => r.static.graphs.map.edges.reverse()],
  [9, "shortest", (_, s) => (s(-1).path = ["A", "B", "A", "C"])],
  [9, "distances", (r) => (r.steps.at(-1).vars.dist.A = 1)],
  [10, "Filled cell", (_, s) => (s(2).cells[1][1] = 2)],
  [10, "Multiple cell", (_, s) => (s(1).cells[1][2] = 3)],
  [10, "Dependency", (_, s) => (s(1).highlight.deps = [[4, 7]])],
  [10, "knapsack value", (_, s) => (s(1).cells[1][1] = 4)],
  [10, "best", (r) => (r.steps.at(-1).vars.best = 0)],
  [10, "backtrack", (_, s) => s(-1).backtrack.push([1, 1])],
];
test.each(negatives)("case %i rejects %s", (n, message, mutate) => {
  const f = JSON.parse(JSON.stringify(files.find((f) => f.order === n)));
  mutate(f.replay, (i) => f.replay.steps.at(i).structures[0]);
  expect(() => validateReplay(f)).toThrow(new RegExp(message, "i"));
});

test("directed DFS compares depth-first discovery in edge order with stack frames", () => {
  const r = new Recorder({
    code: "public class Main { public static void main(String[] args) {} }",
    algorithm: { kind: "dfs", start: "A" },
  });
  const g = r.declareGraph(
    "city",
    {
      directed: true,
      nodes: ["A", "B", "C", "D"].map((id, i) => ({
        id,
        label: id,
        x: 10 + i * 20,
        y: 50,
      })),
      edges: ["AB", "AC", "BD"].map(([from, to]) => ({ from, to })),
    },
    "pending",
  );
  const stack = r.declareStack("pending");
  const step = (event, fn) =>
    r.step(
      { line: 1, event, note: "Trace " + event, keyMoment: event === "pop" },
      fn,
    );
  for (const id of ["A", "B", "D", "C"]) {
    step("push", () => {
      stack.push(id);
      g.setState(id, "frontier");
    });
    step("pop", () => g.setState(stack.pop(), "visiting"));
    step("mark", () => g.setState(id, "visited"));
  }
  step("print", () => {
    r.vars.dist = { A: 0, B: 1, C: 1, D: 2 };
    r.print("order:A,B,D,C|dist:A=0,B=1,C=1,D=2");
  });
  const replay = JSON.parse(JSON.stringify(r.build()));
  validateReplay({ replay, suspects: [] });
  replay.static.graphs.city.edges.reverse();
  expect(() => validateReplay({ replay, suspects: [] })).toThrow(/DFS order/);
});
