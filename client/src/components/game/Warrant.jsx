import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Dialog from "../ui/Dialog";
import SuspectCard from "../cases/SuspectCard";
import Stamp from "../ui/Stamp";
import { useInvestigationStore as useDesk } from "../../store/useInvestigationStore";
export default function Warrant({ close }) {
  const [id, pick] = useState(""),
    [confirm, ask] = useState(false),
    [wrong, miss] = useState(false),
    [error, setError] = useState("");
  const { file, busy, attempt, send } = useDesk(),
    go = useNavigate();
  async function submit() {
    const result = await send("accuse", { suspectId: id });
    if (result?.outcome) {
      go(
        "/cases/" +
          file.caseId +
          "/verdict" +
          (result.mode === "daily" ? "?mode=daily" : ""),
        { replace: true },
      );
      return;
    }
    ask(false);
    pick("");
    miss(!!result);
    if (!result) setError("Could not file warrant. Please retry.");
  }
  return (
    <Dialog large label="Arrest warrant" close={() => !busy && close()}>
      <div className="paper">
        <div className="flex justify-between">
          <span className="serial">
            {file.caseId} · {attempt.accusationsLeft} chances
          </span>
          <button disabled={busy} onClick={close}>
            Cancel
          </button>
        </div>
        <h2>Arrest warrant</h2>
        <div className="portraits">
          {file.suspects.map((p) => (
            <button
              key={p.id}
              disabled={busy}
              aria-pressed={id === p.id}
              onClick={() => {
                pick(p.id);
                ask(false);
                miss(false);
                setError("");
              }}
            >
              <SuspectCard person={p} />
              {id === p.id && <b className="text-red-900">ACCUSED</b>}
            </button>
          ))}
        </div>
        <div role="status">
          {wrong && (
            <div className="shake mb-6">
              <Stamp>Wrong suspect</Stamp>
            </div>
          )}
          {error}
          {confirm && <h3>Stake your badge?</h3>}
        </div>
        <button
          className="accuse"
          disabled={!id || busy}
          onClick={() => (confirm ? submit() : ask(true))}
        >
          {confirm ? "Confirm accusation" : "File warrant"}
        </button>
      </div>
    </Dialog>
  );
}
