import { Link, useParams } from "react-router-dom";
import { MapPin, ArrowRight } from "lucide-react";
import useFiles from "../hooks/useFiles";
import Typewriter from "../components/ui/Typewriter";
import Stamp from "../components/ui/Stamp";
import Loader from "../components/ui/Loader";
import Button from "../components/ui/Button";
import { lazy, Suspense } from "react";
const SuspectCard = lazy(() => import("../components/cases/SuspectCard"));
export default function CaseBriefing() {
  const { caseId } = useParams(),
    { data: c, error } = useFiles(caseId);
  return (
    <section className="wrap py-12">
      <Link to="/cases">← Case Board</Link>
      {error ? (
        <h2>{error}</h2>
      ) : !c ? (
        <Loader />
      ) : (
        <article className="paper mt-9">
          <div className="flex justify-between items-center flex-wrap gap-4 mb-6">
            <span className="serial">{caseId}</span>
            <Stamp>Confidential</Stamp>
          </div>
          <h1>{c.title}</h1>
          <div className="flex gap-2">
            <MapPin />
            {c.setting}
          </div>
          <div className="story my-7">
            <Typewriter text={c.story} />
          </div>
          <h2>Suspects</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {c.suspects.map((person) => (
              <Suspense key={person.id} fallback={<div className="skeleton" />}>
                <SuspectCard person={person} />
              </Suspense>
            ))}
          </div>
          <div className="my-8">
            {c.isTutorial ? "Free hints and no time bonus. " : ""}Identify the
            culprit using the {c.isTutorial ? "stack" : c.topic.toLowerCase()}{" "}
            log and witness accounts.{" "}
            <b>{c.actionPoints} action points available.</b>
          </div>
          {c.bestStars > 0 && (
            <div className="mb-4">
              Best · {"★".repeat(c.bestStars)} · {c.bestScore} pts
            </div>
          )}
          <Button to={"/cases/" + caseId + "/investigate"}>
            {c.status === "in_progress"
              ? "Resume Investigation"
              : c.bestStars
                ? "Replay Case"
                : "Begin Investigation"}{" "}
            <ArrowRight />
          </Button>
          {c.canRewatch && (
            <Link
              className="inline-block underline m-4"
              to={"/cases/" + caseId + "/replay"}
            >
              Rewatch Reenactment
            </Link>
          )}
        </article>
      )}
    </section>
  );
}
