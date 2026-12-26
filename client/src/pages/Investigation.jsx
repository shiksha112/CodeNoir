import { lazy } from "react";
import { useEffect, useState } from "react";
import { Link, useSearchParams, useParams } from "react-router-dom";
import { useInvestigationStore as useDesk } from "../store/useInvestigationStore";
import CoachMarks from "../components/game/CoachMarks";
import { useAuthStore } from "../store/useAuthStore";
const EvidenceBoard = lazy(() => import("../components/game/EvidenceBoard"));
import ActionPointsBar from "../components/game/ActionPointsBar";
import EvidenceWall from "../components/game/EvidenceWall";
import Notebook from "../components/game/Notebook";
import Warrant from "../components/game/Warrant";
import ClueRenderer from "../components/game/ClueRenderer";
import Loader from "../components/ui/Loader";
export default function Investigation() {
  const { user, onboard } = useAuthStore(),
    [hidden, hide] = useState(false);
  const [params] = useSearchParams(),
    mode = params.get("mode") === "daily" ? "daily" : "story";
  const { caseId } = useParams(),
    { id, file, attempt, active, error, load, tab, select } = useDesk(),
    [board, toggle] = useState(false),
    [modal, show] = useState(false);
  useEffect(() => {
    load(caseId, mode);
  }, [caseId, mode, load]);
  useEffect(() => {
    if (!attempt) return;
    function warn(e) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [attempt]);
  if (error)
    return (
      <section className="wrap py-16">
        <h3>{error}</h3>
        <button className="btn mr-5" onClick={() => load(caseId, mode)}>
          Retry
        </button>
        <Link to={mode === "daily" ? "/daily" : "/cases/" + caseId}>
          Briefing
        </Link>
      </section>
    );
  if (!attempt || id !== caseId) return <Loader />;
  return (
    <div className="desk">
      {file.isTutorial && !hidden && !user?.onboarding?.tourDone && (
        <CoachMarks
          finish={() => {
            hide(true);
            select("Evidence");
            window.scrollTo(0, 0);
            onboard({ tourDone: true });
          }}
        />
      )}
      <ActionPointsBar open={() => show(true)} />
      <button
        data-tour="board"
        className="text-amber mt-4 underline"
        onClick={() => toggle(true)}
      >
        Evidence board
      </button>
      {board && (
        <EvidenceBoard
          file={file}
          attempt={attempt}
          close={() => toggle(false)}
        />
      )}
      <div className="surface">
        <div data-tour="wall" data-current={tab === "Evidence"}>
          <EvidenceWall />
        </div>
        <div data-tour="workspace" data-current={tab === "Clue"}>
          <ClueRenderer key={active} />
        </div>
        <div data-tour="notes" data-current={tab === "Notebook"}>
          <Notebook key={attempt.attemptId} />
        </div>
      </div>
      <div className="mobileTabs">
        {["Evidence", "Clue", "Notebook"].map((t) => (
          <button
            key={t}
            aria-pressed={t === tab}
            onClick={() => {
              select(t);
              window.scrollTo(0, 0);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {modal && <Warrant close={() => show(false)} />}
    </div>
  );
}
