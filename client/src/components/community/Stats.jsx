import { useState, useEffect } from "react";
import { animate, useReducedMotion } from "framer-motion";
function Count({ value }) {
  const [n, set] = useState(0),
    reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    const a = animate(0, value, {
      duration: 0.7,
      onUpdate: (x) => set(Math.round(x)),
    });
    return () => a.stop();
  }, [value, reduce]);
  return reduce || n === Math.round(value) ? value : n;
}
export default function Stats({ stats: s }) {
  const rows = [
    ["Cases solved", s.casesSolved],
    ["Finished attempts", s.finishedAttempts],
    ["Accuracy", s.accuracy, "%"],
    ["Average stars", s.averageStars, "★"],
    ["Hints used", s.totalHints],
    ["Mean solve time", s.averageSolveTime, "s"],
    ["Perfect solves", s.perfectSolves],
    ["Fastest solve", s.fastestSolve?.timeTaken, "s"],
  ];
  return (
    <div className="stats">
      {rows.map(([label, value, suffix]) => (
        <article className="panel" key={label}>
          <small>{label}</small>
          <h3>
            {value == null ? (
              "—"
            ) : (
              <>
                <Count value={value} />
                {suffix}
              </>
            )}
          </h3>
          {label === "Fastest solve" && <small>{s.fastestSolve?.title}</small>}
        </article>
      ))}
    </div>
  );
}
