import { useLayoutEffect, useState, useRef } from "react";
import { useInvestigationStore as useDesk } from "../../store/useInvestigationStore";
const stops = [
  [
    "ap",
    "Evidence",
    "Action points",
    "Opening a sealed clue spends points. Read it again for free.",
  ],
  [
    "wall",
    "Evidence",
    "Evidence wall",
    "Open the first envelope. Each solved clue can unlock another.",
  ],
  [
    "workspace",
    "Clue",
    "Clue workspace",
    "Read the Java, choose your answer and submit a finding.",
  ],
  [
    "notes",
    "Notebook",
    "Detective’s notebook",
    "Check verified findings against the suspects’ statements here.",
  ],
  [
    "hints",
    "Evidence",
    "Hints",
    "Use Request hint below a clue. Training hints are free.",
  ],
  [
    "board",
    "Evidence",
    "Evidence board",
    "Pin findings and suspects. Connect two pins to test your theory.",
  ],
  [
    "accuse",
    "Evidence",
    "Accuse",
    "Choose a suspect and file a warrant. Three mistakes close the case.",
  ],
];
export default function CoachMarks({ finish }) {
  const [step, set] = useState(0),
    dialog = useRef(),
    select = useDesk((s) => s.select);
  const [key, tab, title, copy] = stops[step];
  useLayoutEffect(() => {
    const d = dialog.current;
    d.showModal();
    return () => d.close();
  }, []);
  useLayoutEffect(() => {
    select(tab);
    const d = dialog.current;
    let frame;
    function place() {
      const target = document.querySelector('[data-tour="' + key + '"]');
      if (!target) return;
      const r = target.getBoundingClientRect(),
        h = d.offsetHeight;
      Object.assign(d.style, {
        left:
          Math.max(8, Math.min(innerWidth - d.offsetWidth - 8, r.left)) + "px",
        top:
          Math.max(
            6,
            Math.min(
              innerHeight - h - 6,
              r.bottom + h + 16 < innerHeight
                ? r.bottom + 12
                : r.top > h + 16
                  ? r.top - h - 12
                  : innerHeight - h - 8,
            ),
          ) + "px",
      });
      Object.assign(d.querySelector(".cutout").style, {
        left: r.left - 4 + "px",
        top: r.top - 4 + "px",
        width: r.width + 8 + "px",
        height: r.height + 8 + "px",
      });
    }
    function update() {
      frame = requestAnimationFrame(() => {
        document
          .querySelector('[data-tour="' + key + '"]')
          ?.scrollIntoView({ block: "center", behavior: "instant" });
        place();
      });
    }
    update();
    d.querySelector("[data-next]").focus({ preventScroll: true });
    window.addEventListener("resize", update);
    window.addEventListener("scroll", place);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", place);
    };
  }, [key, tab, select]);
  return (
    <dialog
      className="coach"
      aria-label="Training Day tour"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        finish();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          finish();
        }
        if (e.key === "Tab") {
          e.preventDefault();
          const buttons = [
            ...dialog.current.querySelectorAll("button:enabled"),
          ];
          buttons[
            (buttons.indexOf(document.activeElement) +
              (e.shiftKey ? -1 : 1) +
              buttons.length) %
              buttons.length
          ].focus();
        }
      }}
    >
      <div aria-hidden="true" className="cutout" />
      <div aria-live="polite">
        <small className="text-amber">PARTNER · {step + 1} / 7</small>
        <h3>{title}</h3>
        <p>{copy}</p>
      </div>
      <div className="flex items-center justify-between mt-3">
        <button onClick={finish}>Skip</button>
        <button disabled={!step} onClick={() => set(step - 1)}>
          Back
        </button>
        <button
          data-next
          className="btn"
          onClick={() => (step === 6 ? finish() : set(step + 1))}
        >
          {step === 6 ? "Finish" : "Next"}
        </button>
      </div>
    </dialog>
  );
}
