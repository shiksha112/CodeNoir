import { Search, Timer, Lightbulb } from "lucide-react";
import { useState, useEffect } from "react";
import { useInvestigationStore as useDesk } from "../../store/useInvestigationStore";
export default function ActionPointsBar({ open }) {
  const { file, attempt: a, busy, flash } = useDesk();
  const gate = a.evidence;
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const t = Math.max(0, Math.floor((now - Date.parse(a.startedAt)) / 1000));
  return (
    <div className="instrument">
      <h1>{file.title}</h1>
      <div
        data-tour="ap"
        key={flash}
        className={"tokens " + (flash ? "shake" : "")}
      >
        <span className="sr-only">{a.apRemaining} action points left</span>
        {Array.from({ length: a.actionPoints }, (_, i) => (
          <Search
            key={i}
            size={19}
            className={i < a.apRemaining ? "text-amber" : "text-zinc-600"}
          />
        ))}
      </div>
      <span>
        <Timer />
        {String(Math.floor(t / 60)).padStart(2, "0")}:
        {String(t % 60).padStart(2, "0")}
      </span>
      <span
        role="img"
        data-tour="hints"
        aria-label={a.hintsUsed.length + " hints used"}
      >
        <Lightbulb />
        {a.hintsUsed.length}
      </span>
      {gate?.required > 0 && (
        <div className="evidence-progress" role="status" id="evidence-progress">
          Evidence {Math.min(gate.solved, gate.required)}/{gate.required}
          {gate.needsDecisive && <div>Decisive finding needed</div>}
        </div>
      )}
      <button
        aria-describedby={gate?.required ? "evidence-progress" : undefined}
        data-tour="accuse"
        className="accuse"
        disabled={busy || !gate?.eligible}
        onClick={open}
      >
        Accuse
      </button>
    </div>
  );
}
