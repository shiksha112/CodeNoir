import SuspectCard from "../cases/SuspectCard";
import CodeViewer from "./CodeViewer";
export default function AlibiCheckClue({ clue: k, value, set, people }) {
  return (
    <>
      <CodeViewer code={k.code} />
      <p>{k.question}</p>
      <div className="portraits">
        {people.map((p) => (
          <button
            type="button"
            key={p.id}
            aria-pressed={value.suspectId === p.id}
            onClick={() => set({ suspectId: p.id })}
          >
            <SuspectCard
              person={{ ...p, ...k.statements.find((s) => s.id === p.id) }}
            />
          </button>
        ))}
      </div>
    </>
  );
}
