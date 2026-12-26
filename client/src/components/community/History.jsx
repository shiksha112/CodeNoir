export default function History({ activity, xpHistory }) {
  const values = Object.values(xpHistory),
    max = Math.max(...values, 1);
  return (
    <div className="community-columns">
      <article className="panel">
        <h3>Case calendar</h3>
        <p>Last 12 weeks · darker squares mean fewer solves</p>
        <div className="heat">
          {Object.entries(activity).map(([day, n]) => (
            <span
              key={day}
              tabIndex={0}

              role="img"
              aria-label={day + " · " + n + " solved"}
              style={{
                background: n
                  ? "rgba(245,165,36," + Math.min(1, 0.25 + n * 0.22) + ")"
                  : "var(--steel)",
              }}
            />
          ))}
        </div>
      </article>
      <article className="panel">
        <h3>XP history</h3>
        <p>{values.reduce((a, b) => a + b, 0)} XP over 30 days</p>
        <svg
          className="spark"
          role="img"
          aria-label={"Daily XP: " + values.join(", ")}
          viewBox="0 0 300 110"
        >
          <polyline
            fill="none"
            stroke="var(--teal)"
            strokeWidth="2"
            points={values
              .map((n, i) => 5 + i * 10 + "," + (104 - (98 * n) / max))
              .join(" ")}
          />
          {values.map((v, i) => (
            <circle
              key={i}
              cx={5 + i * 10}
              cy={104 - (98 * v) / max}
              r="3"
              fill="var(--teal)"
            >
              <title>
                {Object.keys(xpHistory)[i]} · {v} XP
              </title>
            </circle>
          ))}
        </svg>
      </article>
    </div>
  );
}
