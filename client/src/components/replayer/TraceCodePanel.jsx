import { memo } from "react";
import CodeViewer from "../game/CodeViewer";
function TraceCodePanel({ replay, index }) {
  return (
    <section className="film-panel">
      <h4>
        Main.java <small>Java 17</small>
      </h4>
      <CodeViewer
        code={replay.code}
        line={replay.steps[index].line}
        visited={replay.steps.slice(0, index).map((s) => s.line)}
        moments={replay.steps.filter((s) => s.keyMoment).map((s) => s.line)}
      />
    </section>
  );
}

export default memo(TraceCodePanel);
