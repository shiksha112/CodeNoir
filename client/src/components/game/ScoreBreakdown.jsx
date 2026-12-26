import { useEffect, useState } from "react";
import { animate, motion, useReducedMotion } from "framer-motion";
import { useFx } from "../FxProvider";
import { Star } from "lucide-react";
const labels = {
  base: "Base",
  cluePenalties: "Wrong findings",
  accusationPenalties: "Wrong accusations",
  hintPenalties: "Hints",
  apBonus: "Unused AP",
  timeBonus: "Time bonus",
  boardBonus: "Evidence board",
  final: "Final score",
};
export default function ScoreBreakdown({ v }) {
  const [n, set] = useState(0),
    os = useReducedMotion(),
    reduce = useFx().fxLevel !== "full" || os;
  useEffect(() => {
    if (reduce) return;
    const anim = animate(0, v.breakdown.final, {
      duration: 1.3,
      onUpdate: (x) => set(Math.round(x)),
    });
    return () => anim.stop();
  }, [v, reduce]);
  const max = v.xpAfter + v.xpToNext || 1;
  return (
    <section className="receipt">
      <div className="text-center text-6xl">
        {reduce ? v.breakdown.final : n}
      </div>
      <div className="flex justify-center gap-2 my-4">
        {[1, 2, 3].map((i) => (
          <motion.span
            key={i}
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.2 }}
          >
            <Star
              aria-label={i <= v.stars ? "Earned star" : "Empty star"}
              fill={i <= v.stars ? "#F5A524" : "none"}
            />
          </motion.span>
        ))}
      </div>
      {Object.entries(labels).map(([k, label]) => (
        <div className="flex justify-between" key={k}>
          {label}
          <b>{v.breakdown[k]}</b>
        </div>
      ))}
      <hr className="my-4 border-black" />
      {v.timeTaken}s · +{v.xpAwarded} XP
      {v.mode === "daily" && v.dailyBonus > 0 && (
        <div>Daily bonus included · +{v.dailyBonus} XP</div>
      )}
      <div className="bg-black/20 my-2">
        <motion.div
          className="bg-amber h-3"
          initial={{ width: (100 * v.xpBefore) / max + "%" }}
          animate={{ width: (100 * v.xpAfter) / max + "%" }}
          transition={{ duration: reduce ? 0 : 1.4 }}
        />
      </div>
      {v.rankAfter} · {v.xpAfter} XP
      {v.xpToNext > 0 && <div>{v.xpToNext} XP to next rank</div>}
    </section>
  );
}
