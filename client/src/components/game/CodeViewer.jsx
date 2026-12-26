import Java from "prismjs/components/prism-core";
import "prismjs/components/prism-clike";
import "prismjs/components/prism-java";
import { useMemo, useRef, useEffect } from "react";
function renderTokens(tokens) {
  return tokens.map((t, i) =>
    typeof t === "string" ? (
      t
    ) : (
      <span key={i} className={"token " + t.type}>
        {Array.isArray(t.content) ? renderTokens(t.content) : t.content}
      </span>
    ),
  );
}
export default function CodeViewer({
  code,
  line,
  pick,
  visited = [],
  moments = [],
}) {
  const box = useRef();
  useEffect(() => {
    if (pick || !line) return;
    const el = box.current,
      row = el.children[line - 1];
    if (
      row &&
      (row.offsetTop < el.scrollTop ||
        row.offsetTop + row.offsetHeight > el.scrollTop + el.clientHeight)
    )
      el.scrollTop = row.offsetTop - el.clientHeight / 2;
  }, [line, pick]);
  const rows = useMemo(
    () =>
      code
        .split("\n")
        .map((line, i) => (
          <code key={i}>
            {renderTokens(Java.tokenize(line, Java.languages.java))}
          </code>
        )),
    [code],
  );
  return (
    <div ref={box} className="terminal java-view" tabIndex={0}>
      {rows.map((row, i) => {
        const n = i + 1,
          active = line === n;
        return (
          <div
            key={n}
            data-line={n}
            aria-current={active ? "step" : undefined}
            className={
              (active
                ? pick
                  ? "marked"
                  : "running"
                : visited.includes(n)
                  ? "executed"
                  : "") + (moments.includes(n) ? " crime-line" : "")
            }
          >
            {pick ? (
              <button
                type="button"
                aria-label={"Line " + n}
                aria-pressed={active}
                onClick={() => pick(n)}
              >
                {active ? "▶ " : ""}
                {n}
              </button>
            ) : (
              <span>
                {active && <i>▶</i>}
                {n}
              </span>
            )}
            {row}
          </div>
        );
      })}
    </div>
  );
}
