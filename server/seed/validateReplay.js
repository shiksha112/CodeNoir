import { validateAlgorithms } from "./validateAlgorithms.js";
import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { lintJava } from "./lintJava.js";
const events =
  "visit mark fill choose backtrack relink insert start assign loop compare push pop enqueue dequeue print delete return put get remove".split(
    " ",
  );
const modifies = {
  push: "stack",
  pop: "stack",
  enqueue: "queue",
  dequeue: "queue",
};
export function validateReplay({ replay: r, suspects }) {
  lintJava(r);
  const lines = r.code.split("\n");
  assert(r.steps.length >= 8 && r.steps.length <= 60);
  assert(
    r.steps.some((s) => s.keyMoment === true),
    "No key moment",
  );
  let output = "",
    previous = new Map();
  for (const [i, s] of r.steps.entries()) {
    const label = "Step " + (i + 1);
    assert.equal(s.step, i + 1, label);
    assert(
      Number.isInteger(s.line) && s.line >= 1 && s.line <= lines.length,
      label + " invalid line",
    );
    assert(
      events.includes(s.event) &&
        s.note.trim() &&
        typeof s.keyMoment === "boolean",
      label,
    );
    assert(
      s.vars && typeof s.vars === "object" && !Array.isArray(s.vars),
      label + " invalid variables",
    );
    assert(s.output.startsWith(output), label + " output regressed");
    output = s.output;
    const current = new Map();
    let mutations = 0;
    for (const structure of s.structures) {
      const { id, type, items, highlight } = structure;
      assert(
        id &&
          !current.has(id) &&
          ["stack", "queue", "array", "map", "tree", "graph", "dp"].includes(
            type,
          ),
        label,
      );
      current.set(id, structure);
      if (["tree", "graph", "dp"].includes(type)) {
        if (i)
          assert(
            previous.get(id)?.type === type &&
              previous.get(id).ref === structure.ref,
            label + " changed structure",
          );
        continue;
      }
      for (const item of items)
        if (item.suspectId !== undefined)
          assert(
            suspects.some((p) => p.id === item.suspectId),
            label + " unknown suspect",
          );
      const old = previous.get(id);
      if (i) assert(old?.type === type, label + " changed structure");
      const before = old?.items ?? [];
      if (type === "map") {
        const keys = items.map((t) => t.key);
        assert(
          keys.every((k) => k != null) && new Set(keys).size === keys.length,
          label + " duplicate map key",
        );
        if (
          ["put", "get", "remove"].includes(s.event) &&
          highlight?.kind === s.event
        ) {
          const key = highlight.key;
          assert(key != null, label + " missing key");
          const without = (rows) => rows.filter((v) => v.key !== key);
          if (s.event === "get") assert.deepEqual(items, before, label);
          else {
            assert.deepEqual(without(items), without(before), label);
            if (s.event === "put")
              assert(
                keys.includes(key) &&
                  !isDeepStrictEqual(
                    items.find((v) => v.key === key),
                    before.find((v) => v.key === key),
                  ),
                label,
              );
            else
              assert(
                before.some((v) => v.key === key) && !keys.includes(key),
                label,
              );
            mutations++;
          }
        } else assert.deepEqual(items, before, label);
        continue;
      }
      if (isDeepStrictEqual(before, items)) continue;
      if (!i && type === "array") continue;
      assert.equal(modifies[s.event], type, label + " unexpected change");
      mutations++;
      if (["push", "enqueue"].includes(s.event)) {
        assert.equal(items.length, before.length + 1, label);
        assert.deepEqual(items.slice(0, -1), before, label);
        assert.equal(highlight?.index, items.length - 1, label);
        assert.equal(highlight.kind, s.event, label);
      } else {
        assert(before.length > 0, label);
        assert.deepEqual(
          items,
          s.event === "pop" ? before.slice(0, -1) : before.slice(1),
          label,
        );
      }
    }
    if (i) assert.equal(current.size, previous.size, label);
    assert.equal(
      mutations,
      modifies[s.event] || ["put", "remove"].includes(s.event) ? 1 : 0,
      label + " invalid mutation count",
    );
    previous = current;
  }
  validateAlgorithms(r, suspects);
  assert.equal(output, r.expectedOutput, "Final stdout");
}
