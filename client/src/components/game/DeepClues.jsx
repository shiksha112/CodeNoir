import CodeViewer from "./CodeViewer";
import { ArrowUp, ArrowDown, GripVertical } from "lucide-react";
export function Reconstruct({ clue: k, value, set }) {
  const order = value.order ?? k.items.map((i) => i.id);
  function move(from, to) {
    if (from < 0 || to < 0 || to >= order.length || from === to) return;
    const next = [...order];
    next.splice(to, 0, ...next.splice(from, 1));
    set({ order: next });
  }
  return (
    <>
      <CodeViewer code={k.code} />
      <p>{k.prompt}</p>
      <small>
        Drag or use arrows · {k.structure.toUpperCase()} ·{" "}
        {
          {
            stack: "Last in, first out",
            queue: "First in, first out",
            array: "Index order",
          }[k.structure]
        }
      </small>
      <ol className={"rebuild " + k.structure} aria-live="polite">
        {order.map((id, i) => {
          const label = k.items.find((t) => t.id === id).label;
          return (
            <li
              key={id}
              draggable
              onDragStart={(e) => {
                if (e.currentTarget.closest("fieldset").disabled)
                  return e.preventDefault();
                e.dataTransfer.setData("text/plain", id);
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (!e.currentTarget.closest("fieldset").disabled)
                  move(order.indexOf(e.dataTransfer.getData("text/plain")), i);
              }}
            >
              <GripVertical size={16} />
              <small>
                {k.slotLabels[i] ||
                  (k.structure === "array" ? "[" + i + "]" : "0" + (i + 1))}
              </small>
              <b>{label}</b>
              <button
                disabled={!i}
                aria-label={"Move " + label + " up"}
                onClick={() => move(i, i - 1)}
              >
                <ArrowUp size={18} />
              </button>
              <button
                disabled={i === order.length - 1}
                aria-label={"Move " + label + " down"}
                onClick={() => move(i, i + 1)}
              >
                <ArrowDown size={18} />
              </button>
            </li>
          );
        })}
      </ol>
    </>
  );
}
export function Interrogation({ clue: k, value, set, people }) {
  return (
    <>
      <b>{people.find((p) => p.id === k.suspectId)?.name}</b>
      <p>{k.intro}</p>
      <CodeViewer code={k.code} />
      <p>{k.question}</p>
      {k.claims.map((q) => (
        <fieldset className="testimony" key={q.id}>
          <legend>“{q.text}”</legend>
          {[true, false].map((truth) => (
            <button
              key={String(truth)}
              aria-pressed={value.verdicts?.[q.id] === truth}
              onClick={() =>
                set({ verdicts: { ...value.verdicts, [q.id]: truth } })
              }
            >
              {truth ? "Truth" : "Lie"}
            </button>
          ))}
        </fieldset>
      ))}
    </>
  );
}
