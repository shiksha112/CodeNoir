import { useState } from "react";
import { LockKeyhole, Mail, FolderOpen, CheckCheck } from "lucide-react";
import { useInvestigationStore as useDesk } from "../../store/useInvestigationStore";
import Dialog from "../ui/Dialog";
const labels = {
  sealed: "Locked evidence",
  available: "Sealed envelope",
  inspected: "Open folder",
  solved: "Verified",
};
export default function EvidenceWall() {
  const { attempt: a, active, busy, send, warn } = useDesk();
  const [pending, ask] = useState(null);
  function open(k) {
    if (k.state !== "available") return send("inspect", {}, k.id);
    if (k.cost > a.apRemaining) return warn();
    ask(k);
  }
  return (
    <section className="wall">
      <h2>Evidence wall</h2>
      {a.clues.map((k, i) => {
        const Icon = {
          sealed: LockKeyhole,
          available: Mail,
          inspected: FolderOpen,
          solved: CheckCheck,
        }[k.state];
        return (
          <button
            key={k.id + k.state}
            disabled={busy || k.state === "sealed"}
            aria-pressed={active === k.id}
            className={"pin " + k.state}
            onClick={() => open(k)}
          >
            <span>
              <Icon size={17} />
              {labels[k.state]}
              <b>{k.state === "available" ? k.cost + " AP" : "0" + (i + 1)}</b>
            </span>
            <strong>{k.title}</strong>
          </button>
        );
      })}
      {pending && (
        <Dialog label="Inspect evidence" close={() => ask(null)}>
          <h3>{pending.title}</h3>
          <p>Spend {pending.cost} AP to inspect?</p>
          <button onClick={() => ask(null)}>Cancel</button>
          <button
            className="btn"
            disabled={busy}
            onClick={() => {
              ask(null);
              send("inspect", {}, pending.id);
            }}
          >
            Inspect
          </button>
        </Dialog>
      )}
    </section>
  );
}
