import CodeViewer from "./CodeViewer";
import { Choices } from "./PredictOutputClue";
export default function FindBugClue({ clue: k, value, set }) {
  return (
    <>
      <p>{k.question}</p>
      <b>01 / Pick a line number</b>
      <CodeViewer
        code={k.code}
        line={value.line}
        pick={(line) => set({ line })}
      />
      {value.line && (
        <>
          <b>02 / Choose the fix</b>
          <Choices
            options={k.options}
            value={value.fixIndex}
            pick={(fixIndex) => set({ ...value, fixIndex })}
          />
        </>
      )}
    </>
  );
}
