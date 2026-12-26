import { memo } from "react";
import { useEffect, useState } from "react";
import { useFx } from "../FxProvider";
function ConsolePanel({ output, previous }) {
  const reduce = useFx().fxLevel !== "full";
  const [count, set] = useState(reduce ? output.length : previous.length);
  useEffect(() => {
    if (count >= output.length) return;
    const timer = setTimeout(() => set(count + 1), 32);
    return () => clearTimeout(timer);
  }, [count, output]);
  return (
    <section className="film-panel stdout">
      <h4>
        Console <small>stdout</small>
      </h4>
      <pre>
        {output.slice(0, count)}
        <i className="cursor" />
      </pre>
    </section>
  );
}

export default memo(ConsolePanel);
