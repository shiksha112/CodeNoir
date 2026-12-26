import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Keyboard,
  Diamond,
} from "lucide-react";
export default function ReplayControls({ index, speed, playing, last, act }) {
  return (
    <div className="transport">
      <button
        title="Restart"
        aria-label="Restart"
        onClick={() => act("RESTART")}
      >
        <RotateCcw />
      </button>
      <button
        aria-label="Previous step"
        disabled={!index}
        onClick={() => act("PREV")}
      >
        <SkipBack />
      </button>
      <button
        className="roll"
        aria-label={playing ? "Pause" : "Play"}
        onClick={() => act("TOGGLE")}
      >
        {playing ? <Pause /> : <Play />}
      </button>
      <button
        aria-label="Next step"
        disabled={last}
        onClick={() => act("NEXT")}
      >
        <SkipForward />
      </button>
      <select
        aria-label="Playback speed"
        value={speed}
        onChange={(e) => act("SET_SPEED", Number(e.target.value))}
      >
        {[0.5, 1, 2].map((n) => (
          <option value={n} key={n}>
            {n}x
          </option>
        ))}
      </select>
      <button
        aria-label="Jump to key moment"
        title="Jump to key moment"
        onClick={() => act("NEXT_KEY")}
      >
        <Diamond className="text-crimson" />
        <span>Jump to key moment</span>
      </button>
      <details>
        <summary aria-label="Keyboard">
          <Keyboard />
          <span>Keyboard</span>
        </summary>
        <div>
          Space · Play / pause
          <br />← → · Step
          <br />
          Home / End · First / last
          <br />K · Key moment
          <br />[ ] · Speed
        </div>
      </details>
    </div>
  );
}
