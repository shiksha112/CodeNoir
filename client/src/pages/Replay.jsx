import { lazy } from "react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { game } from "../api";
const TraceReplayer = lazy(
  () => import("../components/replayer/TraceReplayer"),
);
import Loader from "../components/ui/Loader";
export default function Replay() {
  const { caseId } = useParams(),
    [file, set] = useState(),
    [error, fail] = useState("");
  useEffect(() => {
    let active = true;
    game(caseId, "replay")
      .then((r) => {
        if (active) set(r);
      })
      .catch((e) => {
        if (active)
          fail(
            e.status === 403
              ? "The case file is sealed. Solve the case first."
              : e.message,
          );
      });
    return () => {
      active = false;
    };
  }, [caseId]);
  return (
    <section className="wrap py-10">
      <Link to="/cases">← Case Board</Link>
      {error ? (
        <h2 className="mt-8">{error}</h2>
      ) : file ? (
        <>
          <h1>{file.title}</h1>
          <TraceReplayer {...file} />
        </>
      ) : (
        <Loader />
      )}
    </section>
  );
}
