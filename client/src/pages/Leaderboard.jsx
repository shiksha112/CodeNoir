import { useSearchParams } from "react-router-dom";
import Board from "../components/community/Board";
export default function Leaderboard() {
  const [params, set] = useSearchParams();
  const tabs = { daily: "Today", weekly: "This Week", alltime: "All-Time" };
  const type = Object.hasOwn(tabs, params.get("type"))
    ? params.get("type")
    : "daily";
  return (
    <section className="wrap py-12">
      <div className="kicker">Bureau rankings</div>
      <h1>Leaderboard</h1>
      <div className="flex gap-2 mb-6">
        {Object.entries(tabs).map(([key, name]) => (
          <button
            className="chip"
            key={key}
            aria-pressed={type === key}
            onClick={() => set({ type: key })}
          >
            {name}
          </button>
        ))}
      </div>
      <Board key={type} type={type} />
    </section>
  );
}
