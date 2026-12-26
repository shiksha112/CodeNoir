import { useFx } from "../../FxProvider";
import "./diagram.css";
export function describeStructure(s, data, structures = []) {
  const h = s.highlight;
  if (s.type === "tree") {
    const key = (id) => s.nodes.find((n) => n.id === id)?.value;
    return (
      "Tree. " +
      (h ? h.kind + " " + key(s.pointers?.curr ?? h.nodeId) + ". " : "") +
      "Traversal: " +
      (s.visited.map(key).join(", ") || "empty")
    );
  }
  if (s.type === "graph") {
    const nodes = data.graphs[s.ref].nodes,
      lane = structures.find((t) => t.id === s.frontierId);
    const names = (state) =>
      nodes
        .filter((n) => s.nodeState[n.id] === state)
        .map((n) => n.label)
        .join(", ") || "none";
    return (
      "Visiting " +
      names("visiting") +
      ". " +
      (lane?.type === "stack" ? "Stack" : "Queue") +
      ": " +
      (lane?.items
        .map((i) => nodes.find((n) => n.id === i.value)?.label)
        .join(", ") || names("frontier")) +
      ". Visited: " +
      names("visited") +
      (s.path?.length ? ". Route: " + s.path.join(", ") : "")
    );
  }
  if (!h)
    return s.backtrack?.length
      ? "Optimal value " +
          s.cells.at(-1).at(-1) +
          ". Backtrack " +
          s.backtrack.map((p) => p.join(",")).join(" to ")
      : "Base row and column are zero.";
  const [i, j] = h.cell;
  return (
    data.dp[s.ref].rowLabels[i] +
    ", capacity " +
    j +
    ", value " +
    s.cells[i][j] +
    ". " +
    h.formula
  );
}
export default function Diagram({
  children,
  structure,
  staticData,
  structures,
}) {
  const label = describeStructure(structure, staticData, structures);
  return (
    <div
      role="group"
      className="diagram"
      aria-label={label}
      data-motion={useFx().fxLevel === "full"}
    >
      <span className="sr-only" aria-live="polite">
        {label}
      </span>
      {children}
    </div>
  );
}
