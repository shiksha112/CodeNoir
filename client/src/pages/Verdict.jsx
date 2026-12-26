import { lazy } from "react";
import { useDaily } from "../hooks/community";
import { play } from "../services/audioService";
import { useEffect, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { game, files } from "../api";
import { useAuthStore } from "../store/useAuthStore";
const TraceReplayer = lazy(
  () => import("../components/replayer/TraceReplayer"),
);
import Loader from "../components/ui/Loader";
import Stamp from "../components/ui/Stamp";
import Button from "../components/ui/Button";
import Typewriter from "../components/ui/Typewriter";
const BoardReview = lazy(() =>
  import("../components/game/EvidenceBoard").then((m) => ({
    default: m.BoardReview,
  })),
);
import ScoreBreakdown from "../components/game/ScoreBreakdown";
import { BadgeUnlock } from "../components/community/BadgeGrid";
import RankUpModal from "../components/game/RankUpModal";
function DailyReplay({ dateKey, base }) {
  const { data } = useDaily();
  const guest = useAuthStore((s) => s.user?.isGuest);
  if (!data || data.dateKey !== dateKey)
    return <Button to="/daily">Today's case</Button>;
  // The daily endpoint prioritizes an earlier counted win over later practice.
  return (
    <Button className="outlineBtn" to={base + "/investigate?mode=daily"}>
      {guest || data.myResult?.rank != null ? "Practice" : "Retry"}
    </Button>
  );
}

export default function Verdict() {
  const guest = useAuthStore((s) => s.user?.isGuest);
  const [params] = useSearchParams(),
    daily = params.get("mode") === "daily";
  const [unlocks, queue] = useState([]);
  const { caseId } = useParams(),
    go = useNavigate(),
    base = "/cases/" + caseId;
  const solved = useAuthStore((s) => s.user?.solvedCases.includes(caseId));
  const [v, set] = useState(),
    [next, setNext] = useState(),
    [promotion, show] = useState(false),
    [error, fail] = useState("");
  useEffect(() => {
    let alive = true;
    async function read() {
      try {
        const rows = await files(),
          index = rows.findIndex((c) => c.caseId === caseId);
        if (!alive) return;
        if (!daily && !["solved", "failed"].includes(rows[index]?.status))
          return go(base, { replace: true });
        const result = await game(
          caseId,
          "verdict",
          undefined,
          daily ? "daily" : "story",
        );
        if (!alive) return;
        set(result);
        const key = "awards:" + result.attemptId;
        if (result.newBadges?.length && !sessionStorage.getItem(key)) {
          play("unlock");
          queue(result.newBadges);
          sessionStorage.setItem(key, "seen");
        }
        const sequence = [...rows.slice(index + 1), ...rows.slice(0, index)];
        setNext(sequence.find((c) => !c.locked));
        if (result.rankedUp) play("rankUp");
        show(result.rankedUp);
      } catch (e) {
        if (alive) {
          if (e.status === 409) go(base, { replace: true });
          else fail(e.message);
        }
      }
    }
    read();
    return () => {
      alive = false;
    };
  }, [caseId, base, go, daily]);
  if (error)
    return (
      <div className="wrap py-16">
        {error}{" "}
        <button className="btn" onClick={() => location.reload()}>
          Retry
        </button>
      </div>
    );
  if (!v) return <Loader />;
  const won = v.outcome === "solved";
  return (
    <div className={"wrap report " + (won ? "won" : "")}>
      <h1>
        <Stamp>{won ? "Case closed" : "Cold case"}</Stamp>
      </h1>
      {v.mode === "daily" && (
        <article className="dispatch mb-6">
          <h3>Daily result</h3>
          {v.countsForLeaderboard ? (
            <div>
              Counted · +{v.dailyBonus} XP bonus · You’re #
              {v.dailyResult.position} of {v.dailyResult.total}
            </div>
          ) : guest ? (
            "Unranked"
          ) : (
            v.dailyReason
          )}
          <Link className="underline" to="/leaderboard?type=daily">
            Today’s board →
          </Link>
        </article>
      )}
      <div className="results">
        <ScoreBreakdown v={v} />
        <div className="min-w-0">
          <div className="kicker">Culprit · {caseId}</div>
          <h2>{v.culprit.name}</h2>
          <div className="story">
            <Typewriter text={v.solution.reasoning} />
          </div>
          <BoardReview v={v} />
          <h3>Evidence recap</h3>
          {v.recap.map((k) => (
            <details key={k.title}>
              <summary>
                {k.title}{" "}
                {k.isRedHerring && <span className="badge">RED HERRING</span>}
              </summary>
              <b className="text-teal">{k.answerText}</b>
              <p>{k.reveal}</p>
            </details>
          ))}
          <article className="paper mt-10">
            <small>CONCEPT FILE</small>
            <h3>
              <a href="#reenact">Today’s concept · {v.concept.name} ↘</a>
            </h3>
            {v.concept.summary}
          </article>
        </div>
      </div>
      <h2 id="reenact" className="scroll-mt-24">
        Reenact the Crime
      </h2>
      <TraceReplayer replay={v.replay} suspects={v.suspects} />
      <div className="flex flex-wrap gap-6 items-center">
        {next && <Button to={"/cases/" + next.caseId}>Next Case</Button>}
        {daily ? (
          <DailyReplay dateKey={v.dailyDateKey} base={base} />
        ) : (
          <Button className="outlineBtn" to={base + "/investigate"}>
            Replay Case{won || solved ? " · No XP" : ""}
          </Button>
        )}
        <Link to="/cases">Back to Hub</Link>
      </div>
      {!promotion && unlocks.length > 0 && (
        <BadgeUnlock badges={unlocks} close={() => queue([])} />
      )}
      {promotion && (
        <RankUpModal rank={v.rankAfter} close={() => show(false)} />
      )}
    </div>
  );
}
