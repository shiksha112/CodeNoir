import { useState } from "react";
import { Files, Lightbulb } from "lucide-react";
import { useInvestigationStore as useDesk } from "../../store/useInvestigationStore";
import Predict from "./PredictOutputClue";
import Bug from "./FindBugClue";
import Alibi from "./AlibiCheckClue";
import Dialog from "../ui/Dialog";
import Stamp from "../ui/Stamp";
import { Reconstruct, Interrogation } from "./DeepClues";
const renderers = {
  reconstruct: Reconstruct,
  interrogation: Interrogation,
  predict_output: Predict,
  find_bug: Bug,
  alibi_check: Alibi,
};
const banter = [
  "Take another look, partner.",
  "The ink is still wet.",
  "Trust the record.",
  "One detail keeps me up.",
  "Here’s a lead.",
  "Follow the paper trail.",
];
export default function ClueRenderer() {
  const {
    file,
    attempt: a,
    active: id,
    cache,
    hints,
    send,
    busy,
    miss,
  } = useDesk();
  const [value, set] = useState({}),
    [prompt, ask] = useState(false);
  if (!id)
    return (
      <section className="sheet empty">
        <Files size={68} />
        <h2>Clue workspace</h2>
        <p>
          Open an envelope on the evidence wall to start examining the record.
        </p>
      </section>
    );
  const k = cache[id],
    Panel = renderers[k.type],
    finding = a.findings.find((f) => f.id === id);
  const ready =
    value.order ||
    (value.verdicts &&
      Object.keys(value.verdicts).length === k.claims.length) ||
    value.optionIndex != null ||
    value.fixIndex != null ||
    value.suspectId;
  return (
    <section className={"sheet " + (finding ? "verified" : "")}>
      <div className="flex items-center justify-between">
        <span className="serial">{k.type.replaceAll("_", " ")}</span>
        {finding && <Stamp>Verified</Stamp>}
      </div>
      <h2>{k.title}</h2>
      <fieldset disabled={busy || !!finding}>
        <Panel clue={k} value={value} set={set} people={file.suspects} />
      </fieldset>
      {finding ? (
        <p>{finding.text}</p>
      ) : (
        <div key={miss} className={"relative " + (miss ? "shake" : "")}>
          {!!miss && <b className="float">−100</b>}
          <button
            disabled={!ready || busy}
            className="btn"
            onClick={() => send("answer", value)}
          >
            Submit Finding
          </button>
        </div>
      )}
      {hints[id] ? (
        <aside className="bubble">
          <b>
            {
              banter[
                (a.hintsUsed.indexOf(id) + Number(file.order) - 1) %
                  banter.length
              ]
            }
          </b>{" "}
          {hints[id]}
        </aside>
      ) : (
        <button
          disabled={busy}
          className="flex items-center gap-2 mt-6"
          onClick={() => ask(true)}
        >
          <Lightbulb size={17} /> Request hint
        </button>
      )}
      {prompt && (
        <Dialog label="Request hint" close={() => ask(false)}>
          <h3>Ask your partner?</h3>
          <p>
            {file.isTutorial
              ? "Free during training."
              : "Costs 75 points. Reopening is free."}
          </p>
          <button onClick={() => ask(false)}>Cancel</button>
          <button
            className="btn"
            onClick={() => {
              ask(false);
              send("hint");
            }}
          >
            Show hint
          </button>
        </Dialog>
      )}
    </section>
  );
}
