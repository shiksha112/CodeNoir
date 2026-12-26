// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { test, expect, afterEach, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import TreeView, {
  layoutTree,
} from "./src/components/replayer/structures/TreeView";
import GraphView from "./src/components/replayer/structures/GraphView";
import DPTable from "./src/components/replayer/structures/DPTable";
import { describeStructure } from "./src/components/replayer/structures/Diagram";
import { CasebookProgress } from "./src/pages/CaseHub";
import CaseCard from "./src/components/cases/CaseCard";
import FxProvider from "./src/components/FxProvider";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function frames(n) {
  const { replay, suspects } = JSON.parse(
    readFileSync(
      "../server/seed/cases/case-" + String(n).padStart(3, "0") + ".json",
    ),
  );
  return replay.steps.map(({ structures }) => ({
    structures,
    structure: structures[0],
    staticData: replay.static,
    final: replay.steps.at(-1).structures[0],
    suspects,
  }));
}
const describe = (p) =>
  describeStructure(p.structure, p.staticData, p.structures);
test("inorder coordinates keep the root fixed across insertion and traversal", () => {
  const steps = frames(8),
    end = steps.at(-1),
    { nodes, root } = end.final;
  const pos = layoutTree(nodes, root);
  expect(new Set(nodes.map((n) => pos[n.id].x)).size).toBe(nodes.length);
  expect(
    [...nodes].sort((a, b) => pos[a.id].x - pos[b.id].x).map((n) => n.value),
  ).toEqual([20, 30, 40, 50, 60, 70, 80]);
  const { container, rerender } = render(<TreeView {...steps[1]} />);
  const anchor = container.querySelector("g").getAttribute("transform");
  for (const p of steps.slice(1)) {
    rerender(<TreeView {...p} />);
    expect(container.querySelector("g").getAttribute("transform")).toBe(anchor);
    expect(container.querySelectorAll("svg g")).toHaveLength(
      p.structure.nodes.length,
    );
    expect(container.querySelectorAll(".badge")).toHaveLength(
      p.structure.visited.length,
    );
    expect(screen.getByRole("group").getAttribute("aria-label")).toBe(
      describe(p),
    );
  }
  expect(describe(end)).toContain("Traversal: 20, 30, 40, 50, 60, 70, 80");
  expect(container.querySelectorAll("image")).toHaveLength(4);
});
test("graph tracks queue, focusable states, route and reduced motion", () => {
  const steps = frames(9),
    edge = steps.find((p) => p.structure.highlight?.edge);
  const { container, rerender } = render(<GraphView {...edge} />);
  expect(container.querySelector("animateMotion")).toBeTruthy();
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  for (const p of steps) {
    rerender(
      <FxProvider>
        <GraphView {...p} />
      </FxProvider>,
    );
    expect(container.querySelector("animateMotion")).toBeNull();
    expect(container.querySelector("[aria-live]").textContent).toBe(
      describe(p),
    );
    for (const [id, state] of Object.entries(p.structure.nodeState)) {
      expect(
        screen.getByRole("img", {
          name: new RegExp("^" + id + " .*," + " " + state + "$"),
        }).tabIndex,
      ).toBe(0);
    }
  }
  expect(describe(edge)).toContain("Visiting Vault. Queue:");
  expect(
    container.querySelector("polyline").getAttribute("points").split(" "),
  ).toHaveLength(4);
});
test("table exposes real headers, formulas, dependencies and optimal path", () => {
  const steps = frames(10);
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const { container, rerender } = render(
    <FxProvider>
      <DPTable {...steps[0]} />
    </FxProvider>,
  );
  expect(screen.getAllByRole("rowheader")).toHaveLength(5);
  expect(screen.getAllByRole("columnheader")).toHaveLength(9);
  for (const p of steps) {
    rerender(
      <FxProvider>
        <DPTable {...p} />
      </FxProvider>,
    );
    const h = p.structure.highlight;
    expect(container.querySelectorAll("[data-read=true]")).toHaveLength(
      h?.deps?.length ?? 0,
    );
    expect(container.querySelectorAll("[data-path=true]")).toHaveLength(
      p.structure.backtrack.length,
    );
    if (h) {
      expect(container.querySelector(".formula").textContent).toBe(h.formula);
      expect(container.querySelector("[data-active=true]")).toBeTruthy();
    }
  }
  expect(describe(steps.at(-1))).toContain("Optimal value 16");
});
test("casebook excludes training, counts best stars and shows remaining XP", () => {
  const { container } = render(
    <>
      <CasebookProgress
        files={[{ isTutorial: true, bestStars: 3 }, { bestStars: 2 }, {}]}
      />
      <CaseCard
        xp={1160}
        file={{ locked: true, unlockRank: "Chief", unlockXP: 1500 }}
      />
    </>,
  );
  expect(container.textContent).toContain("1 / 2 solved");
  expect(container.textContent).toContain("Stars 2 / 6");
  expect(
    container.querySelector("[pathLength]").getAttribute("stroke-dasharray"),
  ).toBe("50 100");
  expect(screen.getByText("Reach Chief: 340 XP to go")).toBeTruthy();
});
