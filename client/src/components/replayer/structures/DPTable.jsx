import { useEffect, useRef, useState } from "react";
import { useFx } from "../../FxProvider";
import Diagram from "./Diagram";
function Count({ value }) {
  const [n, set] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let frame;
    function tick(t) {
      const p = Math.min(1, Math.max(0, (t - start) / 220));
      set(Math.round(p * value));
      if (p < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return (
    <>
      <span aria-hidden="true">{n}</span>
      <span className="sr-only">{value}</span>
    </>
  );
}
export default function DPTable(props) {
  const { structure: s, staticData } = props,
    { rowLabels, colLabels } = staticData.dp[s.ref],
    h = s.highlight,
    full = useFx().fxLevel === "full",
    target = useRef();
  useEffect(() => {
    const el = target.current;
    if (el) {
      const rail = el.closest(".diagram-scroll");
      rail.scrollLeft = el.offsetLeft - rail.clientWidth / 2;
    }
  }, [h]);
  return (
    <Diagram {...props}>
      <div className="formula">
        {h?.formula ??
          (s.backtrack?.length
            ? "Best = " + s.cells.at(-1).at(-1)
            : "dp[0][c] = dp[i][0] = 0")}
      </div>
      <div
        tabIndex={0}
        role="region"
        aria-label="Knapsack worksheet"
        className="diagram-scroll"
      >
        <table className="haul">
          <thead>
            <tr>
              <th scope="col">Capacity</th>
              {colLabels.map((v, i) => (
                <th key={i} title={v} scope="col">
                  {v}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {s.cells.map((row, i) => (
              <tr key={i}>
                <th scope="row">{rowLabels[i]}</th>
                {row.map((value, j) => {
                  const here = (p) => p?.[0] === i && p[1] === j,
                    active = here(h?.cell),
                    dep = h?.deps?.some(here),
                    idx = s.backtrack?.findIndex(here) ?? -1;
                  const next = idx >= 0 ? s.backtrack[idx + 1] : null;
                  return (
                    <td
                      key={j}
                      ref={active ? target : null}
                      data-active={active}
                      data-path={idx >= 0}
                      data-read={!!dep}
                      data-filled={value !== null}
                    >
                      {full && active && h.kind === "fill" ? (
                        <Count value={value} />
                      ) : (
                        (value ?? "·")
                      )}
                      {dep && <span>reads</span>}
                      {next && (next[1] === j ? " ↑" : " ↖")}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Diagram>
  );
}
