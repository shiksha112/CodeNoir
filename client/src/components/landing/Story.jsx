import { useSound } from "../../services/audioService";
import { useState, useRef, useEffect } from "react";
import { motion, useScroll, useTransform, animate } from "framer-motion";
import { Link } from "react-router-dom";
import { api } from "../../api";
import { useFx } from "../FxProvider";
import Button from "../ui/Button";
const faq = [
  [
    "Do I need an account?",
    "Try the demo here or play as a guest for 24 hours. Upgrade to save your files.",
  ],
  [
    "Do I need Java experience?",
    "Training Day explains your first stack. You read short Java snippets and never need a compiler.",
  ],
  [
    "What happens if I get stuck?",
    "Request a hint. It costs 75 points once per clue and is free in training.",
  ],
  [
    "How does the daily case work?",
    "Everyone sees the same case. Your first eligible solve before reset counts.",
  ],
  [
    "Can I revisit a case?",
    "Reopen a case to improve your score or watch the reenactment for free.",
  ],
];
const features = [
  ["Daily Case", "A fresh assignment each day."],
  ["Evidence Board", "Tie witnesses to verified findings."],
  ["Crime Reenactment", "Step through the code behind the crime."],
  ["Badges", "Collect a record of your best work."],
  ["Leaderboards", "Compare daily scores and weekly XP."],
];
function Envelope() {
  const ref = useRef(),
    { fxLevel } = useFx(),
    full = fxLevel === "full";
  const { scrollYProgress: p } = useScroll({
    target: ref,
    offset: ["start end", "end center"],
  });
  const rotateX = useTransform(p, [0.1, 0.35], [0, 180]),
    y = useTransform(p, [0.35, 0.75], [100, -87]),
    opacity = useTransform(p, [0.62, 0.76], [0, 1]),
    scale = useTransform(p, [0.76, 0.9, 1], [0, 1.25, 1]);
  return (
    <div ref={ref} className="dispatchDemo" aria-hidden="true">
      <div className="packet">
        <motion.div
          className="flap"
          style={{
            rotateX: full ? rotateX : 180,
            zIndex: useTransform(p, (v) => (full && v < 0.24 ? 3 : 0)),
          }}
        />
        <motion.div className="exhibit" style={{ y: full ? y : -87 }}>
          EXHIBIT A<br />
          int ticket = 7;
          <br />
          <motion.mark style={{ opacity: full ? opacity : 1 }}>
            System.out.print(ticket);
          </motion.mark>
          <motion.b style={{ scale: full ? scale : 1, rotate: -9 }}>
            VERIFIED
          </motion.b>
        </motion.div>
      </div>
    </div>
  );
}
export function MiniCase() {
  const { play } = useSound();
  const [open, show] = useState(false),
    [choice, pick] = useState(null);
  return (
    <article className="panel">
      <small className="kicker">Practice file · No sign-in</small>
      <h2>Solve one in 60 seconds</h2>
      {!open ? (
        <button className="btn" onClick={() => show(true)}>
          Open sealed envelope
        </button>
      ) : (
        <>
          <pre className="overflow-auto py-5 text-teal">
            {
              "var tray = new ArrayDeque<Integer>();\ntray.push(4);\ntray.push(9);\nSystem.out.print(tray.pop());"
            }
          </pre>
          <p>Which number prints?</p>
          <div className="choices">
            {[4, 9, 13].map((n) => (
              <button
                key={n}
                aria-pressed={choice === n}
                onClick={() => {
                  pick(n);
                  play(n === 9 ? "stamp" : "error");
                }}
              >
                {n}
              </button>
            ))}
          </div>
          <div role="status">
            {choice !== null && (
              <>
                <strong className="stamp">
                  {choice === 9 ? "Verified" : "Look again"}
                </strong>
                <p>
                  {choice === 9
                    ? "The last number pushed comes off first."
                    : "Pop takes the top number. Try again."}
                </p>
                <Link className="text-amber underline" to="/cases">
                  Open the real case files
                </Link>
              </>
            )}
          </div>
        </>
      )}
    </article>
  );
}
function Count({ value, label }) {
  const ref = useRef(),
    { fxLevel } = useFx();
  useEffect(() => {
    if (fxLevel !== "full") {
      ref.current.textContent = value;
      return;
    }
    const a = animate(0, value, {
      duration: 1,
      onUpdate: (v) => {
        if (ref.current) ref.current.textContent = Math.round(v);
      },
    });
    return () => a.stop();
  }, [value, fxLevel]);
  return (
    <div>
      <b ref={ref} className="block text-amber text-3xl">
        {value}
      </b>
      {label}
    </div>
  );
}
export default function Story() {
  const [files, set] = useState(null),
    [stats, save] = useState();
  useEffect(() => {
    api
      .get("/public/cases-preview")
      .then(set)
      .catch(() => set([]));
    api
      .get("/public/stats")
      .then(save)
      .catch(() => {});
  }, []);
  return (
    <div className="wrap storySections">
      <section id="how" className="grid md:grid-cols-3 gap-5">
        <h2 className="sr-only">Investigation skills</h2>
        {[
          [
            "Predict the Output",
            "Trace each line before the log prints.",
            "> 7",
          ],
          ["Debug the Evidence", "Find the faulty line and repair it.", "≠"],
          ["Deduce the Culprit", "Match the facts to a single alibi.", "◎"],
        ].map(([title, copy, icon], i) => (
          <article key={title} className="panel">
            <span aria-hidden="true" className={"micro m" + i}>
              {icon}
            </span>
            <h3>{title}</h3>
            <p>{copy}</p>
          </article>
        ))}
      </section>
      <section className="grid md:grid-cols-2 items-center">
        <Envelope />
        <MiniCase />
      </section>
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {features.map(([title, caption]) => (
          <article key={title} className="panel">
            <h3>{title}</h3>
            <p>{caption}</p>
          </article>
        ))}
      </section>
      {files === null ? (
        <div className="skeleton" />
      ) : (
        files.length > 0 && (
          <section>
            <h2>Case files</h2>
            <div
              className="fileStrip"
              tabIndex={0}
              role="region"
              aria-label="Case previews"
            >
              {files.map((f) => (
                <article key={f.title} className="paper">
                  <small>
                    {f.topic} · {f.difficulty}
                  </small>
                  <h3>{f.title}</h3>
                  <p>{f.tagline}</p>
                </article>
              ))}
            </div>
          </section>
        )
      )}
      {stats && (
        <section className="flex flex-wrap gap-8 justify-around">
          {Object.entries(stats).map(([k, v]) => (
            <Count
              key={k}
              value={v}
              label={
                {
                  publishedCases: "Published files",
                  detectives: "Detectives",
                  casesSolved: "Cases solved",
                }[k]
              }
            />
          ))}
        </section>
      )}
      <section>
        <h2>Questions at the desk</h2>
        {faq.map(([q, a]) => (
          <details className="py-3 border-b border-steel" key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
        <Button className="mt-8" to="/cases">
          Open the case files
        </Button>
      </section>
    </div>
  );
}
