import { useState } from "react";
import { useInvestigationStore as useDesk } from "../../store/useInvestigationStore";
import Typewriter from "../ui/Typewriter";
import SuspectCard from "../cases/SuspectCard";
export default function Notebook() {
  const { attempt: a, file, hints } = useDesk(),
    key = "notes:" + a.attemptId;
  const [tab, set] = useState("Findings"),
    [marks, mark] = useState(() =>
      JSON.parse(localStorage.getItem(key) || "{}"),
    );
  function toggle(id, value) {
    const next = { ...marks, [id]: value };
    mark(next);
    localStorage.setItem(key, JSON.stringify(next));
  }
  const title = (id) => a.clues.find((k) => k.id === id).title;
  return (
    <section className="book">
      <h2>Detective’s notebook</h2>
      <div className="bookmarks">
        {["Findings", "Suspects", "Hints"].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => set(t)}>
            {t}
          </button>
        ))}
      </div>
      <div aria-live="polite" hidden={tab !== "Findings"}>
        {!a.findings.length && "Verified findings will appear here."}
        {a.findings.map((f) => (
          <article key={f.id}>
            <b>{title(f.id)}</b>
            <Typewriter text={f.text} />
          </article>
        ))}
      </div>
      {tab === "Hints" &&
        (!a.hintsUsed.length
          ? "No hints requested."
          : a.hintsUsed.map((id) => (
              <article key={id}>
                <b>{title(id)}</b>
                {hints[id]}
              </article>
            )))}
      {tab === "Suspects" &&
        file.suspects.map((p) => (
          <div className="my-5" key={p.id}>
            <SuspectCard person={p} />
            <select
              aria-label={"Mark " + p.name}
              value={marks[p.id] || "Neutral"}
              onChange={(e) => toggle(p.id, e.target.value)}
            >
              {["Neutral", "Suspect", "Cleared"].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </div>
        ))}
    </section>
  );
}
