import assert from "node:assert/strict";
function freeze(value) {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}
export class ReplayRecorder {
  structures = [];
  steps = [];
  static = {};
  vars = {};
  output = "";
  constructor({ code, language = "java", algorithm }) {
    this.code = code;
    this.language = language;
    this.algorithm = algorithm;
  }
  add(id, type, data, config, ref = id) {
    assert(
      !this.steps.length && !this.structures.some((s) => s.id === id),
      "Declare unique structures before recording",
    );
    const s = { id, type, label: id, ...data };
    if (config) {
      const key = type === "graph" ? "graphs" : type;
      (this.static[key] ??= {})[ref] = structuredClone(config);
      s.ref = ref;
    }
    this.structures.push(s);
    return s;
  }
  declareTree(id, config = { bst: true }) {
    const s = this.add(
      id,
      "tree",
      { root: null, nodes: [], visited: [], pointers: {} },
      config,
    );
    const get = (id) => s.nodes.find((n) => n.id === id);
    return {
      insert: (parentId, side, node) => {
        assert(
          node.id && !get(node.id) && Number.isInteger(node.value),
          "Invalid tree node",
        );
        const parent = get(parentId);
        if (parentId === null) {
          assert(!s.root, "Root exists");
          s.root = node.id;
        } else {
          assert(
            parent && ["left", "right"].includes(side) && parent[side] === null,
            "Invalid attachment",
          );
          parent[side] = node.id;
        }
        s.nodes.push({ ...node, left: null, right: null });
        s.highlight = { nodeId: parentId ?? node.id, kind: "insert" };
        s.pointers = { curr: node.id, parent: parentId };
      },
      focus: (id, kind = "visit") => {
        assert(get(id), "Missing node");
        s.highlight = { nodeId: id, kind };
        s.pointers = { curr: id };
        if (kind === "visit") s.visited.push(id);
      },
    };
  }
  declareGraph(id, config, frontierId, ref = id) {
    const s = this.add(
      id,
      "graph",
      {
        frontierId,
        nodeState: Object.fromEntries(
          config.nodes.map((n) => [n.id, "unvisited"]),
        ),
      },
      config,
      ref,
    );
    return {
      setState: (id, state, edge) => {
        const states = ["unvisited", "frontier", "visiting", "visited"];
        assert(
          Object.hasOwn(s.nodeState, id) &&
            states.indexOf(state) === states.indexOf(s.nodeState[id]) + 1,
          "Illegal graph transition",
        );
        s.nodeState[id] = state;
        s.highlight = { node: id, kind: state, ...(edge ? { edge } : {}) };
      },
      path: (ids) => {
        s.path = [...ids];
      },
    };
  }
  lane(id, type) {
    const s = this.add(id, type, { items: [] });
    const queue = type === "queue";
    return {
      [queue ? "enqueue" : "push"]: (value) => {
        s.items.push({ value });
        s.highlight = {
          index: s.items.length - 1,
          kind: queue ? "enqueue" : "push",
        };
      },
      [queue ? "dequeue" : "pop"]: () => {
        assert(s.items.length, "Empty " + type);
        s.highlight = {
          index: queue ? 0 : s.items.length - 1,
          kind: queue ? "dequeue" : "pop",
        };
        return (queue ? s.items.shift() : s.items.pop()).value;
      },
      get length() {
        return s.items.length;
      },
    };
  }
  declareQueue(id) {
    return this.lane(id, "queue");
  }
  declareStack(id) {
    return this.lane(id, "stack");
  }
  declareDP(id, config, ref = id) {
    const cells = config.rowLabels.map((_, i) =>
      config.colLabels.map((_, j) => (i && j ? null : 0)),
    );
    const s = this.add(id, "dp", { cells, backtrack: [] }, config, ref);
    return {
      read: (i, j) => {
        assert(Number.isFinite(cells[i]?.[j]), "Cell not filled");
        return cells[i][j];
      },
      fill: (i, j, value, { deps, formula }) => {
        assert(
          cells[i]?.[j] === null && Number.isFinite(value),
          "Invalid or repeated fill",
        );
        assert(
          deps.every(([a, b]) => Number.isFinite(cells[a]?.[b])),
          "Unfilled dependency",
        );
        cells[i][j] = value;
        s.highlight = { cell: [i, j], kind: "fill", deps, formula };
      },
      backtrack: (path, formula = "Trace the optimal set") => {
        assert(
          path.length && path.every(([i, j]) => Number.isFinite(cells[i]?.[j])),
          "Invalid backtrack",
        );
        s.backtrack = structuredClone(path);
        s.highlight = { kind: "backtrack", cell: path.at(-1), formula };
      },
    };
  }
  print(value) {
    this.output += (this.output ? "\n" : "") + value;
  }
  step({ line, event, note, keyMoment = false }, fn = () => {}) {
    assert(
      Number.isInteger(line) &&
        line > 0 &&
        line <= this.code.split("\n").length,
      "Line outside code",
    );
    assert(this.steps.length < 60, "Too many steps");
    for (const s of this.structures) delete s.highlight;
    fn(this);
    this.steps.push(
      freeze(
        structuredClone({
          step: this.steps.length + 1,
          line,
          event,
          note,
          keyMoment,
          vars: this.vars,
          output: this.output,
          structures: this.structures,
        }),
      ),
    );
  }
  build() {
    assert(this.steps.length, "Empty replay");
    return structuredClone({
      language: this.language,
      code: this.code,
      static: this.static,
      algorithm: this.algorithm,
      expectedOutput: this.output,
      finalState: this.output.split("\n").at(-1),
      steps: this.steps,
    });
  }
}
export default ReplayRecorder;
