import { portrait } from "./structures/Item";
import { play as sound } from "../../services/audioService";
import { useCallback, useEffect, useRef, useState } from "react";
import { Play, Film } from "lucide-react";
import useTracePlayer from "./useTracePlayer";
import TraceCodePanel from "./TraceCodePanel";
import StructureRenderer from "./structures/StructureRenderer";
import SceneView from "./SceneView";
import VariablesPanel from "./VariablesPanel";
import ConsolePanel from "./ConsolePanel";
import NarrationCard from "./NarrationCard";
import Timeline from "./Timeline";
import ReplayControls from "./ReplayControls";
import "./player.css";
export default function TraceReplayer({ replay, suspects = [] }) {
  const { steps } = replay;
  useEffect(() => {
    for (const person of suspects) {
      const img = new Image();
      img.src = portrait(person);
    }
  }, [suspects]);
  const root = useRef(null);
  const [tab, setTab] = useState("Code"),
    [started, start] = useState(false),
    [scene, show] = useState(false),
    [predict, enable] = useState(false),
    [quiz, ask] = useState(null);
  const actor = steps
    .flatMap((s) => s.structures)
    .find((s) => s.items?.some((i) => i.suspectId));
  const intercept = useCallback(
    (n) => {
      const s = steps[n];
      if (!predict || !["pop", "dequeue", "print"].includes(s?.event))
        return false;
      const prior = steps[n - 1].structures.find((t) => t.id === actor?.id);
      const target =
        s.event === "print"
          ? suspects.find(
              (p) =>
                p.name.split(" ")[0] === s.output.trim().split("\n").at(-1),
            )?.id
          : prior?.items.at(s.event === "pop" ? -1 : 0)?.suspectId;
      if (!target) return false;
      ask({ n, target });
      return true;
    },
    [predict, actor, suspects, steps],
  );
  const player = useTracePlayer(steps, intercept);
  const { index, send, next, speed } = player;
  useEffect(() => {
    if (index) sound("typeTick");
  }, [index]);
  const step = steps[index],
    prev = steps[index - 1],
    last = steps.length - 1;
  const act = useCallback(
    (type, value) => {
      start(true);
      if (type === "SET_SPEED") return send(type, { speed: value });
      if (quiz && ["NEXT", "TOGGLE"].includes(type)) {
        if (quiz.choice) {
          send("GOTO", { index: quiz.n });
          ask(null);
        }
        return;
      }
      ask(null);
      if (type === "NEXT") next();
      else send(type, { index: value });
    },
    [next, quiz, send],
  );
  useEffect(() => {
    function key(e) {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.defaultPrevented ||
        document.querySelector("dialog[open]") ||
        e.target.closest?.("input,select,textarea,[contenteditable]")
      )
        return;
      const rect = root.current.getBoundingClientRect();
      if (rect.top >= innerHeight || rect.bottom < 0) return;
      if (e.key === " " && e.target.closest?.("button,summary,a")) return;
      const cmd = {
        " ": ["TOGGLE"],
        arrowleft: ["PREV"],
        arrowright: ["NEXT"],
        home: ["GOTO", 0],
        end: ["GOTO", last],
        k: ["NEXT_KEY"],
        "[": ["SET_SPEED", Math.max(0.5, speed / 2)],
        "]": ["SET_SPEED", Math.min(2, speed * 2)],
      }[e.key.toLowerCase()];
      if (cmd) {
        e.preventDefault();
        act(...cmd);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [act, last, speed]);
  return (
    <div
      role="region"
      className="player"
      ref={root}
      tabIndex={0}
      aria-label="Trace replayer"
    >
      <div className="film-head">
        <Film />
        <strong>RECONSTRUCTION</strong>
        {actor && (
          <>
            <button
              aria-pressed={scene}
              onClick={() => {
                show(!scene);
                setTab("Code");
                start(true);
              }}
            >
              Crime scene
            </button>
            <button
              aria-pressed={predict}
              onClick={() => {
                enable(!predict);
                ask(null);
              }}
            >
              Predict Mode
            </button>
          </>
        )}
      </div>
      <div className="frames">
        <div data-show={tab === "Code"}>
          {scene ? (
            <SceneView
              step={step}
              structure={step.structures.find((s) => s.id === actor.id)}
              suspects={suspects}
            />
          ) : (
            <TraceCodePanel replay={replay} index={index} />
          )}
        </div>
        <div className="monitors">
          <div data-show={tab === "Structure"}>
            <StructureRenderer
              replay={replay}
              structures={step.structures}
              suspects={suspects}
            />
          </div>
          <div data-show={tab !== "Code"}>
            <VariablesPanel vars={step.vars} previous={prev?.vars} />
          </div>
          <div data-show={tab === "Console"}>
            <ConsolePanel
              key={step.output}
              output={step.output}
              previous={prev?.output || ""}
            />
          </div>
        </div>
        {!started && (
          <div className="film-cover">
            <button
              className="btn"
              onClick={() => {
                act("TOGGLE");
                root.current.focus({ preventScroll: true });
              }}
            >
              <Play />
              Play Reenactment
            </button>
          </div>
        )}
      </div>
      <div className="dock">
        {quiz ? (
          <div className="quiz" aria-live="polite">
            <b>Who leaves next?</b>
            {!quiz.choice ? (
              suspects.map((p) => (
                <button
                  key={p.id}
                  onClick={() => ask({ ...quiz, choice: p.id })}
                >
                  {p.name}
                </button>
              ))
            ) : (
              <>
                <span>
                  {quiz.choice === quiz.target ? "Correct" : "Incorrect"} ·{" "}
                  {suspects.find((p) => p.id === quiz.target)?.name}
                </span>
                <button onClick={() => act("NEXT")}>Continue</button>
              </>
            )}
          </div>
        ) : (
          <NarrationCard step={step} total={steps.length} />
        )}
        <Timeline steps={steps} index={index} jump={(i) => act("GOTO", i)} />
        <ReplayControls {...player} last={index === last} act={act} />
        <div className="film-tabs">
          {["Code", "Structure", "Console"].map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
