import { motion } from "framer-motion";
function points(values) {
  return values
    .map((value, i) => {
      const a = (i * 2 * Math.PI) / values.length;
      return [110 + Math.sin(a) * value, 110 - Math.cos(a) * value].join(",");
    })
    .join(" ");
}
export default function SkillRadar({ skills }) {
  return (
    <article className="panel">
      <h3>Detective skills</h3>
      <svg
        viewBox="0 0 220 220"
        className="radar"
        role="img"
        aria-label={skills
          .map(
            (s) =>
              s.label + " " + (s.score == null ? "No data" : s.score + "%"),
          )
          .join(", ")}
      >
        {[25, 50, 75, 100].map((n) => (
          <polygon
            key={n}
            fill="none"
            stroke="#ffffff38"
            points={points(skills.map(() => n))}
          />
        ))}
        {skills.map((_, i) => (
          <polygon
            key={i}
            points={points(skills.map((_, k) => (k === i ? 100 : 0)))}
            stroke="#ffffff38"
          />
        ))}
        <motion.polygon
          initial={{ points: points(skills.map(() => 0)) }}
          animate={{ points: points(skills.map((s) => s.score)) }}
          fill="#f5a5244a"
          stroke="var(--amber)"
          strokeWidth="2"
        />
      </svg>
      {skills.map((s) => (
        <div className="flex justify-between" key={s.label}>
          {s.label}
          <b className="text-amber">
            {s.score == null ? "No data" : s.score + "%"}
          </b>
        </div>
      ))}
    </article>
  );
}
