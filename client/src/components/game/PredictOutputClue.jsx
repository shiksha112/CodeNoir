import CodeViewer from "./CodeViewer";
export function Choices({ options, pick, value }) {
  return (
    <div className="choices">
      {options.map((option, i) => (
        <button
          type="button"
          key={i}
          aria-pressed={value === i}
          onClick={() => pick(i)}
        >
          <b>{"ABCDEFGHIJKLMNOPQRSTUVWXYZ"[i]}</b>
          {option}
        </button>
      ))}
    </div>
  );
}
export default function PredictOutputClue({ clue: k, value, set }) {
  return (
    <>
      <CodeViewer code={k.code} />
      <p>{k.question}</p>
      <Choices
        options={k.options}
        value={value.optionIndex}
        pick={(optionIndex) => set({ optionIndex })}
      />
    </>
  );
}
