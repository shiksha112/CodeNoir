import assert from "node:assert/strict";
function validateTree(frames, config, algorithm, people) {
  assert(algorithm?.kind === "bst-insert-traverse", "Missing BST algorithm");
  let prior = { nodes: [], visited: [], root: null },
    order = [];
  for (const [s, step] of frames) {
    const byId = new Map(s.nodes.map((n) => [n.id, n]));
    assert(
      s.nodes.length <= 9 && s.nodes.length === byId.size,
      "Tree size or duplicate id",
    );
    const added = s.nodes.filter(
      (n) => !prior.nodes.some((p) => p.id === n.id),
    );
    assert(
      prior.nodes.every((n) => byId.has(n.id)),
      "Tree node removed",
    );
    assert(
      added.length === Number(step.event === "insert"),
      "Tree shape changes only on insert",
    );
    const expected = prior.nodes.map((n) => ({ ...n }));
    if (added.length) {
      const child = added[0];
      assert(child.left === null && child.right === null, "Insert one leaf");
      if (prior.nodes.length) {
        const p = expected.find((n) => n.id === s.pointers?.parent);
        assert(
          p && s.highlight?.nodeId === p.id,
          "Highlight the insertion parent",
        );
        const side = child.value < p.value ? "left" : "right";
        assert(p[side] === null, "BST insert requires a missing child");
        p[side] = child.id;
      } else assert(s.root === child.id, "First insert must be root");
    }
    if (!added.length || prior.root)
      assert.equal(s.root, prior.root, "Tree root moved");
    for (const n of expected)
      assert.deepEqual(byId.get(n.id), n, "Tree node moved or changed");
    const seen = new Set(),
      levels = [];
    order = [];
    function walk(id, min, max, depth) {
      if (id === null) return;
      const n = byId.get(id);
      assert(n && !seen.has(id), "Tree cycle or unknown node");
      seen.add(id);
      assert(
        Number.isInteger(n.value) &&
          (!config.bst || (n.value > min && n.value < max)),
        "BST invariant",
      );
      assert(!n.suspectId || people.has(n.suspectId), "Unknown tree suspect");
      (levels[depth] ??= []).push(id);
      if (algorithm.traversal === "preorder") order.push(id);
      walk(n.left, min, n.value, depth + 1);
      if (algorithm.traversal === "inorder") order.push(id);
      walk(n.right, n.value, max, depth + 1);
      if (algorithm.traversal === "postorder") order.push(id);
    }
    walk(s.root, -Infinity, Infinity, 0);
    if (algorithm.traversal === "level") order = levels.flat();
    assert(
      seen.size === byId.size && order.length === seen.size,
      "Disconnected tree or invalid traversal",
    );
    assert(
      s.visited.every((id) => seen.has(id)) &&
        s.visited.length >= prior.visited.length &&
        prior.visited.every((id, i) => s.visited[i] === id),
      "Tree visits must append existing nodes",
    );
    if (s.highlight)
      assert(
        seen.has(s.highlight.nodeId) &&
          ["visit", "compare", "insert", "found"].includes(s.highlight.kind),
        "Invalid tree highlight",
      );
    for (const id of Object.values(s.pointers ?? {}))
      assert(id === null || seen.has(id), "Unknown tree pointer");
    prior = s;
  }
  assert.deepEqual(prior.visited, order, "Incorrect tree traversal");
  return (
    algorithm.traversal +
    ":" +
    prior.visited
      .map((id) => prior.nodes.find((n) => n.id === id).value)
      .join(",")
  );
}
function validateGraph(frames, { nodes, edges, directed }, algorithm, people) {
  const ids = nodes.map((n) => n.id),
    adj = new Map(ids.map((id) => [id, []]));
  assert(
    nodes.length <= 10 && edges.length <= 16 && adj.size === nodes.length,
    "Graph size or duplicate id",
  );
  for (const [i, n] of nodes.entries()) {
    assert(
      [n.x, n.y].every((x) => Number.isFinite(x) && x >= 5 && x <= 95),
      "Graph coordinate out of range",
    );
    assert(
      nodes.slice(0, i).every((p) => Math.hypot(n.x - p.x, n.y - p.y) >= 12),
      "Graph nodes overlap",
    );
    assert(!n.suspectId || people.has(n.suspectId), "Unknown graph suspect");
  }
  for (const { from, to } of edges) {
    assert(adj.has(from) && adj.has(to), "Unknown edge endpoint");
    adj.get(from).push(to);
    if (!directed) adj.get(to).push(from);
  }
  const { kind, start } = algorithm;
  assert(
    ["bfs", "dfs"].includes(kind) && adj.has(start),
    "Invalid graph algorithm",
  );
  const expected = [],
    dist = new Map([[start, 0]]);
  if (kind === "bfs") {
    const pending = [start];
    while (pending.length) {
      const id = pending.shift();
      expected.push(id);
      for (const v of adj.get(id))
        if (!dist.has(v)) {
          dist.set(v, dist.get(id) + 1);
          pending.push(v);
        }
    }
  } else {
    function dfs(id) {
      expected.push(id);
      for (const v of adj.get(id))
        if (!dist.has(v)) {
          dist.set(v, dist.get(id) + 1);
          dfs(v);
        }
    }
    dfs(start);
  }
  const states = ["unvisited", "frontier", "visiting", "visited"],
    order = [];
  let previous = {};
  for (const [s, step] of frames) {
    assert(
      !s.nodes && !s.edges && s.frontierId === frames[0][0].frontierId,
      "Graph topology must be static",
    );
    const lane = step.structures.find((t) => t.id === s.frontierId);
    assert(
      lane?.type === (kind === "bfs" ? "queue" : "stack"),
      "Invalid frontier structure",
    );
    const held = lane.items.map((i) => i.value);
    assert(
      held.every((id) => adj.has(id)) && new Set(held).size === held.length,
      "Invalid frontier entries",
    );
    assert.deepEqual(
      Object.keys(s.nodeState).sort(),
      [...ids].sort(),
      "Missing graph states",
    );
    let active = 0;
    for (const id of ids) {
      const idx = states.indexOf(s.nodeState[id]),
        last = states.indexOf(previous[id] ?? "unvisited");
      assert(
        idx >= last && idx <= last + 1,
        "Graph state moved backwards or skipped",
      );
      assert((idx === 1) === held.includes(id), "Graph frontier mismatch");
      if (idx === 2) {
        active++;
        if (last !== 2) order.push(id);
      }
    }
    assert(active <= 1, "Multiple visiting nodes");
    if (s.highlight) {
      assert(adj.has(s.highlight.node), "Unknown graph highlight");
      const edge = s.highlight.edge;
      if (edge)
        assert(adj.get(edge[0])?.includes(edge[1]), "Invalid highlighted edge");
    }
    previous = s.nodeState;
  }
  assert.deepEqual(
    order,
    expected,
    "Incorrect " + kind.toUpperCase() + " order",
  );
  assert(
    expected.every((id) => previous[id] === "visited"),
    "Traversal unfinished",
  );
  const [last, step] = frames.at(-1);
  if (last.path) {
    const path = last.path;
    assert(
      path[0] === start &&
        path.slice(1).every((id, i) => adj.get(path[i])?.includes(id)),
      "Invalid graph path",
    );
    if (kind === "bfs")
      assert(path.length - 1 === dist.get(path.at(-1)), "Path is not shortest");
  }
  if (step.vars.order !== undefined)
    assert.equal(
      step.vars.order,
      order.join(","),
      "Incorrect final visit order",
    );
  const actual = step.vars.dist;
  assert.deepEqual(
    actual,
    Object.fromEntries(dist),
    "Incorrect graph distances",
  );
  return (
    "order:" +
    order.join(",") +
    "|dist:" +
    ids
      .filter((id) => dist.has(id))
      .map((id) => id + "=" + actual[id])
      .join(",")
  );
}
function knapsack(
  frames,
  { params: { weights: w, values: v, capacity: cap }, rowLabels, colLabels },
) {
  const n = w.length;
  assert(
    n >= 1 &&
      n <= 5 &&
      Number.isInteger(cap) &&
      cap >= 1 &&
      cap <= 8 &&
      v.length === n &&
      rowLabels.length === n + 1 &&
      colLabels.length === cap + 1,
    "DP size or labels",
  );
  assert(
    w.every((x) => Number.isInteger(x) && x > 0) && v.every(Number.isInteger),
    "Invalid DP parameters",
  );
  const table = Array.from({ length: n + 1 }, () => Array(cap + 1).fill(0));
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= cap; j++)
      table[i][j] = Math.max(
        table[i - 1][j],
        w[i - 1] <= j ? v[i - 1] + table[i - 1][j - w[i - 1]] : 0,
      );
  let before,
    path = [];
  for (const [s, step] of frames) {
    const { cells, highlight: h, backtrack = [] } = s;
    assert(
      cells.length === n + 1 && cells.every((r) => r.length === cap + 1),
      "Invalid DP dimensions",
    );
    let change;
    cells.forEach((row, i) =>
      row.forEach((x, j) => {
        if (!i || !j) assert.equal(x, 0, "DP base cells");
        else if (!before) assert.equal(x, null, "DP must start empty");
        else if (before[i][j] !== x) {
          assert(
            before[i][j] === null && Number.isFinite(x),
            "Filled cell changed",
          );
          assert(!change, "Multiple cell changes");
          change = [i, j];
        }
        if (x !== null)
          assert.equal(x, table[i][j], "Incorrect knapsack value");
      }),
    );
    if (h) {
      assert(
        ["fill", "read", "compare", "choose", "backtrack"].includes(h.kind) &&
          cells[h.cell[0]]?.[h.cell[1]] !== undefined,
        "Invalid DP highlight",
      );
      for (const [a, b] of h.deps ?? [])
        assert(Number.isFinite(before?.[a]?.[b]), "Dependency not yet filled");
    }
    if (!change)
      assert(
        step.event !== "fill" && h?.kind !== "fill",
        "Fill without a cell change",
      );
    if (backtrack.length) {
      assert(
        cells.every((row) => row.every(Number.isFinite)),
        "Backtrack before table completion",
      );
      if (backtrack.length > path.length)
        assert(
          step.event === "backtrack" &&
            h?.kind === "backtrack" &&
            h.cell.join() === backtrack.at(-1).join(),
          "Invalid backtrack highlight",
        );
    }
    if (change) {
      assert(
        step.event === "fill" && h?.kind === "fill",
        "DP mutation outside fill",
      );
      assert.deepEqual(change, h.cell, "Wrong fill target");
      const [i, j] = change,
        reads = [[i - 1, j]];
      if (j >= w[i - 1]) reads.push([i - 1, j - w[i - 1]]);
      assert.deepEqual(h.deps, reads, "Incorrect recurrence dependencies");
    }
    assert.deepEqual(
      backtrack.slice(0, path.length),
      path,
      "Backtrack changed",
    );
    path = backtrack;
    before = cells;
  }
  assert.deepEqual(before, table, "Incomplete knapsack table");
  const best = frames.at(-1)[1].vars.best;
  assert.equal(best, table[n][cap], "Incorrect best value");
  assert.deepEqual(path[0], [n, cap], "Backtrack origin");
  let value = 0;
  for (let k = 1; k < path.length; k++) {
    const [i, j] = path[k - 1],
      [r, c] = path[k];
    assert(
      r === i - 1 && r >= 0 && c >= 0 && (c === j || c === j - w[r]),
      "Invalid backtrack walk",
    );
    const gain = c === j ? 0 : v[r];
    assert.equal(table[i][j], table[r][c] + gain, "Suboptimal backtrack");
    value += gain;
  }
  assert(
    value === best && (path.at(-1)[0] === 0 || path.at(-1)[1] === 0),
    "Incomplete optimal backtrack",
  );
  return (
    "table:" + before.map((row) => row.join(" ")).join("|") + "|best:" + best
  );
}
export const recurrenceValidators = { knapsack01: knapsack };
export function validateAlgorithms(r, suspects) {
  const people = new Set(suspects.map((p) => p.id));
  for (const s of r.steps[0].structures) {
    if (!["tree", "graph", "dp"].includes(s.type)) continue;
    const config = r.static?.[s.type === "graph" ? "graphs" : s.type]?.[s.ref];
    assert(config, "Missing static reference");
    const check = {
      tree: validateTree,
      graph: validateGraph,
      dp: recurrenceValidators[config.recurrence],
    }[s.type];
    assert(
      check &&
        (s.type !== "dp" ||
          Object.hasOwn(recurrenceValidators, config.recurrence)),
      "Unknown recurrence",
    );
    const state = check(
      r.steps.map((step) => [step.structures.find((t) => t.id === s.id), step]),
      config,
      r.algorithm,
      people,
    );
    assert.equal(state, r.finalState, "Canonical final state mismatch");
    assert.equal(
      r.steps.at(-1).output.split("\n").at(-1),
      state,
      "Final stdout mismatch",
    );
  }
}
