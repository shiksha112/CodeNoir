import { Link } from "react-router-dom";
import { Mail, Clock } from "lucide-react";
import { useDaily, useResource } from "../../hooks/community";
import { useAuthStore } from "../../store/useAuthStore";
import Loader from "../ui/Loader";
import Button from "../ui/Button";
import Retry from "./Retry";
function Preview({ id }) {
  const r = useResource("/cases/" + id + "?mode=daily");
  return r.error ? (
    <Retry {...r} />
  ) : r.data ? (
    <article className="story mt-6">
      <small>{r.data.setting}</small>
      <div>{r.data.story}</div>
    </article>
  ) : (
    <Loader />
  );
}
export default function DailyBanner() {
  const r = useDaily();
  return <DailyCard result={r} />;
}
export function DailyCard({ full, result: r }) {
  const guest = useAuthStore((s) => s.user?.isGuest);
  const { data: d, countdown } = r;
  if (r.error) return <Retry {...r} />;
  if (!d) return <Loader />;
  const ranked = !guest && d.myResult?.rank != null;
  const c = d.case,
    path = "/cases/" + c.caseId;
  return (
    <section className="dispatch">
      <div className="flex flex-wrap justify-between items-center gap-2">
        <Link to="/daily" className="flex gap-2 items-center">
          <Mail size={19} />
          TODAY'S CASE
        </Link>
        <span className="flex gap-2 items-center">
          <Clock size={17} /> <span>{countdown}</span> to midnight IST
        </span>
      </div>
      <h2>{c.title}</h2>
      <div>
        {c.difficulty} · {c.topic} · {c.xpReward} XP on first solve
        {guest && d.status !== "solved" && " · Unranked"}
        {!guest && d.status !== "solved" && " · +50 daily"}
      </div>
      {full && <Preview key={c.caseId} id={c.caseId} />}
      <div className="flex justify-between gap-4 mt-6 flex-wrap items-center">
        <span>{d.playersSolved} detectives solved it today</span>
        {d.status === "solved" ? (
          <Link to={path + "/replay"}>
            Solved {"★".repeat(d.myResult.stars)} ·{" "}
            {ranked ? "#" + d.myResult.rank : "Unranked"} · Rewatch
          </Link>
        ) : d.status === "failed" ? (
          <span>
            Failed ·{" "}
            <Link className="underline" to={path + "/investigate?mode=daily"}>
              {guest ? "Practice" : "Retry"}
            </Link>
          </span>
        ) : (
          <Button to={path + "/investigate?mode=daily"}>
            {d.status === "new" ? "Open Case" : "Resume"}
          </Button>
        )}
      </div>
    </section>
  );
}
