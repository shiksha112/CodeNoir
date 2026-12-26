import { useId } from "react";
import { useFx } from "../../FxProvider";
import Diagram from "./Diagram";
const palette = {
  unvisited: "var(--ash)",
  frontier: "var(--amber)",
  visiting: "var(--amber)",
  visited: "var(--teal)",
};
export default function GraphView(props) {
  const { structure: s, staticData } = props,
    { nodes, edges, directed } = staticData.graphs[s.ref],
    marker = useId(),
    motion = useFx().fxLevel === "full";
  const get = (id) => nodes.find((n) => n.id === id),
    point = (id) => get(id).x + "," + get(id).y;
  const edge = s.highlight?.edge;
  return (
    <Diagram {...props}>
      <svg className="road-map" viewBox="0 0 100 100">
        <defs>
          <marker
            id={marker}
            markerWidth="5"
            markerHeight="5"
            refX="10"
            refY="2.5"
            orient="auto"
          >
            <path d="M0 0L5 2.5L0 5Z" fill="var(--ash)" />
          </marker>
        </defs>
        {edges.map(({ from, to }, i) => (
          <path
            key={i}
            d={"M" + point(from) + "L" + point(to)}
            stroke="var(--ash)"
            strokeWidth=".8"
            markerEnd={directed ? "url(#" + marker + ")" : undefined}
          />
        ))}
        {s.path?.length > 0 && (
          <polyline
            points={s.path.map(point).join(" ")}
            stroke="crimson"
            strokeWidth="2.4"
            fill="none"
          />
        )}
        {edge && motion && (
          <circle opacity="0" key={edge.join()} r="1.7" fill="var(--amber)">
            <set attributeName="opacity" to="1" dur=".48s" />
            <animateMotion
              dur=".48s"
              path={"M" + point(edge[0]) + "L" + point(edge[1])}
            />
          </circle>
        )}
        {nodes.map(({ id, label, x, y }) => {
          const state = s.nodeState[id];
          return (
            <g
              key={id}
              role="img"
              aria-label={id + " " + label + ", " + state}
              tabIndex={0}
              transform={"translate(" + x + " " + y + ")"}
            >
              <circle
                className={state === "visiting" ? "signal" : ""}
                stroke={palette[state]}
                strokeWidth=".8"
                fill={state === "frontier" ? "var(--ink)" : palette[state]}
                r="4.6"
              />
              <text
                fontSize="4.5"
                y="1.5"
                fill={state === "frontier" ? "white" : "black"}
              >
                {id}
              </text>
              <text
                fontSize="4"
                y={y > 90 ? -6 : 9.5}
                stroke="#0c0c12"
                strokeWidth="1"
                paintOrder="stroke"
              >
                {label}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="map-key">
        {[
          "Unvisited",
          props.structures?.find((t) => t.id === s.frontierId)?.type === "stack"
            ? "In stack"
            : "In queue",
          "Visiting",
          "Visited",
        ].map((v, i) => (
          <span key={v} style={{ color: Object.values(palette)[i] }}>
            {i === 1 ? "○ " : "● "}
            {v}
          </span>
        ))}
      </div>
      <ul className="sr-only">
        {nodes.map((n) => (
          <li key={n.id}>
            {n.label}, {s.nodeState[n.id]}, adjacent to{" "}
            {edges
              .flatMap((e) =>
                e.from === n.id
                  ? [get(e.to).label]
                  : !directed && e.to === n.id
                    ? [get(e.from).label]
                    : [],
              )
              .join(", ") || "none"}
          </li>
        ))}
      </ul>
    </Diagram>
  );
}
