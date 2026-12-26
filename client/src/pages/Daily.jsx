import { useDaily } from "../hooks/community";
import { DailyCard } from "../components/community/DailyBanner";
import { useAuthStore } from "../store/useAuthStore";
import Board from "../components/community/Board";
import { Link } from "react-router-dom";
export default function Daily() {
  const result = useDaily();
  const guest = useAuthStore((s) => s.user?.isGuest);
  return (
    <section className="wrap py-12">
      <h1>Daily case</h1>
      <DailyCard full result={result} />
      <article className="panel my-8">
        <h3>How the daily works</h3>
        <p>
          Every detective gets the same file.{" "}
          {guest
            ? "Guest attempts are unranked."
            : "Your first solve before reset counts on today's board and earns 50 bonus XP, even after a failed attempt. Further daily runs are practice."}{" "}
          Solving any case keeps your streak alive.
        </p>
      </article>
      <h2>Today’s top five</h2>
      {result.data && (
        <Board key={result.data.dateKey} type="daily" limit={5} />
      )}
      <Link className="text-amber" to="/leaderboard?type=daily">
        Full leaderboard →
      </Link>
    </section>
  );
}
