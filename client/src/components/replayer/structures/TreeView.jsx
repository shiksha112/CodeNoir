import { useMemo, useRef, useEffect } from "react";
import Diagram from "./Diagram";
import { portrait } from "./Item";
const column = 64;
export function layoutTree(nodes, root) {
  const positions = {},
    map = new Map(nodes.map((n) => [n.id, n]));
  let idx = 0;
  function walk(id, d) {
    const node = map.get(id);
    if (!node) return;
    walk(node.left, d + 1);
    positions[id] = { x: 48 + idx++ * column, y: 44 + d * 106 };
    walk(node.right, d + 1);
  }
  walk(root, 0);
  return positions;
}
export default function TreeView(props) {
  const { structure: s, final = s, suspects = [] } = props;
  const pos = useMemo(() => layoutTree(final.nodes, final.root), [final]);
  const person = (n) => suspects.find((p) => p.id === n.suspectId);
  const rail = useRef(),
    x = pos[s.pointers?.curr ?? s.highlight?.nodeId]?.x;
  useEffect(() => {
    const el = rail.current;
    if (x != null) el.scrollLeft = x - el.clientWidth / 2;
  }, [x]);
  return (
    <Diagram {...props}>
      <div
        ref={rail}
        className="diagram-scroll"
        tabIndex={0}
        role="region"
        aria-label="Registry tree"
      >
        <svg
          aria-hidden="true"
          width={final.nodes.length * column + 32}
          height={Math.max(44, ...Object.values(pos).map((p) => p.y)) + 62}
        >
          {s.nodes.flatMap((n) =>
            [n.left, n.right]
              .filter(Boolean)
              .map((id) => (
                <line
                  key={id}
                  stroke="var(--ash)"
                  strokeWidth="2"
                  pathLength="1"
                  className="branch"
                  x1={pos[n.id].x}
                  y1={pos[n.id].y}
                  x2={pos[id].x}
                  y2={pos[id].y}
                />
              )),
          )}
          {s.nodes.map((n) => {
            const { x, y } = pos[n.id],
              p = person(n),
              i = s.visited.indexOf(n.id),
              kind = s.highlight?.nodeId === n.id ? s.highlight.kind : null;
            return (
              <g key={n.id} transform={"translate(" + x + " " + y + ")"}>
                <circle
                  r="20"
                  className={
                    kind === "compare"
                      ? "signal"
                      : s.highlight?.kind === "insert" &&
                          s.pointers?.curr === n.id
                        ? "emerge"
                        : undefined
                  }
                  fill="var(--ink)"
                  strokeWidth={kind ? 3 : 1}
                  stroke={
                    kind === "found"
                      ? "var(--teal)"
                      : kind
                        ? "var(--amber)"
                        : "var(--ash)"
                  }
                />
                <text y="5">{n.value}</text>
                {p && (
                  <>
                    <image
                      href={portrait(p)}
                      x="-39"
                      y="-16"
                      width="28"
                      height="28"
                      className="tree-photo"
                    />
                    <text y="39" fontSize="12">
                      {p.name}
                    </text>
                  </>
                )}
                {i >= 0 && (
                  <>
                    <circle cx="19" cy="-13" r="10" fill="var(--amber)" />
                    <text x="19" y="-9" fill="black" fontSize="12">
                      {i + 1}
                    </text>
                  </>
                )}
              </g>
            );
          })}
          {Object.entries(s.pointers ?? {}).map(
            ([name, id]) =>
              id && (
                <text
                  key={name}
                  className="tree-pointer"
                  style={{
                    transform:
                      "translate(" +
                      pos[id].x +
                      "px," +
                      (pos[id].y - 26) +
                      "px)",
                  }}
                  fill="var(--amber)"
                  fontSize="12"
                >
                  {name}
                </text>
              ),
          )}
        </svg>
      </div>
      <ul className="sr-only">
        {s.nodes.map((n) => (
          <li key={n.id}>
            {n.value} {person(n)?.name}, left{" "}
            {s.nodes.find((a) => a.id === n.left)?.value ?? "none"}, right{" "}
            {s.nodes.find((a) => a.id === n.right)?.value ?? "none"}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2 p-2">
        Traversal{" "}
        {s.visited.map((id) => (
          <span key={id} className="badge">
            {s.nodes.find((n) => n.id === id).value}
          </span>
        ))}
      </div>
    </Diagram>
  );
}
