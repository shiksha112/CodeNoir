export default function Timeline({ steps, index, jump }) {
  return (
    <div className="film-track">
      <input
        aria-label="Replay position"
        type="range"
        min="1"
        max={steps.length}
        value={index + 1}
        onChange={(e) => jump(Number(e.target.value) - 1)}
      />
      <div>
        {steps.map((s, i) => (
          <button
            key={i}
            tabIndex={-1}
            title={s.note}
            aria-label={"Jump to step " + s.step}
            aria-current={index === i ? "step" : undefined}
            onClick={() => jump(i)}
            data-event={s.event}
            className={s.keyMoment ? "diamond" : ""}
          >
            <i />
          </button>
        ))}
      </div>
    </div>
  );
}
