import { memo } from "react";
import { play } from "../../services/audioService";
import { useState, useEffect, useRef } from "react";
import { api, game } from "../../api";
import Dialog from "../ui/Dialog";
import "./board.css";
const clamp = (n) => Math.max(0, Math.min(3000, n));
export default function EvidenceBoard({ file, attempt, close, report }) {
  const [board, set] = useState(report?.board),
    [error, fail] = useState(""),
    [saving, lock] = useState(false),
    [conflict, warn] = useState(),
    [dirty, mark] = useState(false);
  const [note, write] = useState(""),
    [selected, select] = useState(""),
    [kind, choose] = useState("suspects"),
    [label, name] = useState("");
  const drag = useRef(),
    viewport = useRef();
  const id = file?.caseId,
    mode = attempt?.mode;
  useEffect(() => {
    if (report) return;
    let alive = true;
    game(id, "board", undefined, mode)
      .then((r) => {
        if (alive) set(r.board);
      })
      .catch((e) => {
        if (alive) fail(e.message);
      });
    return () => {
      alive = false;
    };
  }, [id, mode, report]);
  const { nodes = [], links = [] } = board ?? {};
  const people = (report ?? file).suspects,
    findings = report?.recap ?? attempt.findings;
  const pins = [
    ...people.map((p) => ({ kind: "suspect", refId: p.id, title: p.name })),
    ...findings.map((f) => ({
      kind: "finding",
      refId: f.id,
      title: f.title ?? attempt.clues.find((k) => k.id === f.id)?.title,
    })),
  ];
  const node = (id) => nodes.find((n) => n.id === id);
  const title = (n) =>
    n.text ??
    pins.find((p) => p.kind === n.kind && p.refId === n.refId)?.title ??
    n.refId;
  function update(fields) {
    if (report || saving) return;
    if (
      fields.nodes?.length > nodes.length ||
      fields.links?.length > links.length
    )
      play("pin");
    set({ ...board, ...fields });
    mark(true);
    fail("");
  }
  function add(pin) {
    let slot = 0,
      x,
      y;
    do {
      const compact = viewport.current?.clientWidth < 480;
      const row = pin.kind === "finding" ? 1 : pin.kind === "note" ? 2 : 0;
      x =
        20 +
        (slot % 5) * 210 +
        (row === 1 ? 55 : 0) +
        Math.floor(slot / 80) * 1080;
      y = 24 + ((Math.floor(slot / 5) + row) % 16) * 185;
      if (compact && slot < 12) {
        x = pin.kind === "finding" ? 100 : 16;
        y = 16 + slot * 176;
      }
      slot++;
    } while (
      nodes.some(
        (n) => x < 3000 && Math.abs(n.x - x) < 185 && Math.abs(n.y - y) < 160,
      )
    );
    if (x > 3000) return fail("Move a pin to make room.");
    update({ nodes: [...nodes, { ...pin, x, y, id: crypto.randomUUID() }] });
    requestAnimationFrame(() =>
      viewport.current?.scrollTo({
        left: Math.max(0, x - 120),
        top: Math.max(0, y - 100),
      }),
    );
  }
  function move(n, x, y) {
    update({
      nodes: nodes.map((p) =>
        p.id === n.id ? { ...p, x: clamp(x), y: clamp(y) } : p,
      ),
    });
  }
  function pick(to) {
    if (drag.current?.moved) {
      drag.current = null;
      return;
    }
    if (!selected || selected === to) return select(selected ? "" : to);
    if (
      links.length >= 120 ||
      links.some((l) => l.from === selected && l.to === to && l.kind === kind)
    )
      return fail("Duplicate string or connection limit reached.");
    update({
      links: [
        ...links,
        { id: crypto.randomUUID(), from: selected, to, kind, label },
      ],
    });
    select("");
    name("");
  }
  async function save() {
    lock(true);
    fail("");
    try {
      await api.put("/cases/" + encodeURIComponent(id) + "/board", board, {
        params: { mode },
      });
      close();
    } catch (e) {
      if (e.board) warn(e.board);
      else fail(e.message);
      lock(false);
    }
  }
  function cancel() {
    if (!saving && (!dirty || window.confirm("Discard unsaved board changes?")))
      close();
  }
  const actions = useRef();
  actions.current = {
    move,
    pick,
    remove(n) {
      select("");
      update({
        nodes: nodes.filter((p) => p !== n),
        links: links.filter((l) => l.from !== n.id && l.to !== n.id),
      });
    },
  };
  return (
    <Dialog large label="Evidence board" close={cancel}>
      <div className="theory">
        <header className="flex flex-wrap gap-4 items-center">
          <h3 className="mr-auto">Evidence board</h3>
          <button disabled={saving} onClick={cancel}>
            {dirty ? "Discard" : "Close"}
          </button>
          {!report && (
            <button
              className="btn"
              disabled={!dirty || saving || !!conflict}
              onClick={save}
            >
              {saving ? "Saving…" : "Save & close"}
            </button>
          )}
        </header>
        {error && <p role="alert">{error}</p>}
        {conflict && (
          <p role="alert">
            A newer board was saved elsewhere.{" "}
            <button
              className="underline"
              onClick={() => {
                set(conflict);
                warn(null);
                mark(false);
                select("");
              }}
            >
              Load latest and discard local edits
            </button>
          </p>
        )}
        {board && (
          <>
            {!report && (
              <fieldset disabled={saving} className="supplies">
                <div>
                  {pins.map(({ kind, refId, title }) => (
                    <button
                      key={kind + refId}
                      disabled={
                        nodes.length >= 60 ||
                        nodes.some((n) => n.kind === kind && n.refId === refId)
                      }
                      onClick={() => add({ kind, refId })}
                    >
                      + {title}
                    </button>
                  ))}
                  <input
                    placeholder="Write a note"
                    aria-label="Note"
                    maxLength={140}
                    value={note}
                    onChange={(e) => write(e.target.value)}
                  />
                  <button
                    disabled={!note.trim() || nodes.length >= 60}
                    onClick={() => {
                      add({ kind: "note", text: note.trim() });
                      write("");
                    }}
                  >
                    Pin note
                  </button>
                </div>
                <div>
                  <select
                    aria-label="String type"
                    value={kind}
                    onChange={(e) => choose(e.target.value)}
                  >
                    {["suspects", "clears", "related"].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                  <input
                    maxLength={40}
                    aria-label="String label"
                    placeholder="Optional label"
                    value={label}
                    onChange={(e) => name(e.target.value)}
                  />
                  <span role="status">
                    {selected
                      ? "Pick another pin to connect, or tap again to cancel."
                      : "Select two pins to connect. Drag or use arrow keys to move."}
                  </span>
                </div>
                <small>
                  Earn 50 points for tying two decisive findings to the culprit
                  without clearing them.
                </small>
              </fieldset>
            )}
            <div className="cork" ref={viewport}>
              <div
                style={{
                  position: "relative",
                  width: Math.max(880, ...nodes.map((n) => n.x + 220)),
                  height: Math.max(540, ...nodes.map((n) => n.y + 190)),
                }}
              >
                <svg width="100%" height="100%" aria-hidden="true">
                  {links.map((l) => {
                    const a = node(l.from),
                      b = node(l.to);
                    return (
                      <line
                        key={l.id}
                        x1={a.x + 90}
                        y1={a.y + 8}
                        x2={b.x + 90}
                        y2={b.y + 8}
                        stroke={
                          l.kind === "clears"
                            ? "#73ead2"
                            : l.kind === "related"
                              ? "#ffe09f"
                              : "#f53239"
                        }
                        strokeWidth="4"
                      />
                    );
                  })}
                </svg>
                {nodes.map((n) => (
                  <Pin
                    key={n.id}
                    n={n}
                    picked={selected === n.id}
                    report={report}
                    saving={saving}
                    title={title(n)}
                    findings={findings}
                    drag={drag}
                    api={actions}
                  />
                ))}
              </div>
            </div>
            {links.map((l) => (
              <div className="stringRow" key={l.id}>
                {title(node(l.from))} · <b>{l.kind}</b> · {title(node(l.to))}{" "}
                {l.label && " / " + l.label}{" "}
                {!report && (
                  <button
                    onClick={() =>
                      update({ links: links.filter((i) => i !== l) })
                    }
                  >
                    Cut string
                  </button>
                )}
              </div>
            ))}
          </>
        )}
      </div>
    </Dialog>
  );
}
export function BoardReview({ v }) {
  const [open, show] = useState(false),
    r = v.boardReview;
  if (!r) return null;
  return (
    <article className="panel my-5">
      <h3>Board review · +{r.bonus}</h3>
      <p>{r.summary}</p>
      <p>
        {r.decisiveLinks.length} decisive · {r.redHerringLinks.length} false
        leads {r.clearedCulprit && " · Culprit cleared"}
      </p>
      {!!v.board.nodes.length && (
        <button className="underline" onClick={() => show(true)}>
          Review evidence board
        </button>
      )}
      {open && <EvidenceBoard report={v} close={() => show(false)} />}
    </article>
  );
}

const Pin = memo(function Pin({
  n,
  picked,
  report,
  saving,
  title,
  findings,
  drag,
  api,
}) {
  return (
    <div
      className={"slip " + n.kind}
      key={n.id}
      style={{ left: n.x, top: n.y }}
      data-picked={picked}
    >
      <button
        disabled={!!report || saving}
        onClick={() => api.current.pick(n.id)}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, n };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const dx = e.clientX - d.x,
            dy = e.clientY - d.y;
          if (Math.hypot(dx, dy) > 4) {
            d.moved = true;
            api.current.move(n, d.n.x + dx, d.n.y + dy);
          }
        }}
        onKeyDown={(e) => {
          const offset = {
            ArrowLeft: [-15, 0],
            ArrowRight: [15, 0],
            ArrowUp: [0, -15],
            ArrowDown: [0, 15],
          }[e.key];
          if (offset) {
            e.preventDefault();
            api.current.move(n, n.x + offset[0], n.y + offset[1]);
          }
        }}
      >
        <small>{n.kind}</small>
        <strong>{title}</strong>
        {n.kind === "finding" &&
          findings.find((f) => f.id === n.refId)?.[report ? "reveal" : "text"]}
      </button>
      {!report && (
        <button
          aria-label={"Unpin " + title}
          onClick={() => {
            api.current.remove(n);
          }}
        >
          ×
        </button>
      )}
    </div>
  );
});
