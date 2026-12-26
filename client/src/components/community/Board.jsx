import { Link } from "react-router-dom";
import { useLeaderboard } from "../../hooks/community";
import { useAuthStore } from "../../store/useAuthStore";
import Avatar from "./Avatar";
import Retry from "./Retry";
import Loader from "../ui/Loader";
import Badge from "../ui/Badge";
export default function Board({ type, limit = 50 }) {
  const id = useAuthStore((s) => s.user?.id);
  const r = useLeaderboard(type, limit),
    { data, entries, more } = r;
  const daily = type === "daily";
  function row(e) {
    return (
      <Link
        key={e.userId}
        to={"/profile/" + e.userId}
        className={"rank-row " + (e.userId === id ? "mine" : "")}
      >
        <b>#{e.position}</b>
        <Avatar seed={e.avatarSeed} />
        <strong>{e.name}</strong>
        <Badge>{e.rank}</Badge>
        <span>
          {e.value} {daily ? "pts · " + e.timeTaken + "s" : "XP"}
        </span>
      </Link>
    );
  }
  return (
    <div className="board">
      {entries.length > 0 && (
        <>
          <div className="podium">{entries.slice(0, 3).map(row)}</div>
          <div className="standings">{entries.slice(3).map(row)}</div>
        </>
      )}
      {r.error ? (
        <Retry {...r} />
      ) : !data ? (
        <Loader />
      ) : !entries.length ? (
        <div className="panel">
          {daily
            ? "No detectives have closed today's case yet. Be the first."
            : "No ranked detectives yet."}
        </div>
      ) : (
        entries.length < data.total &&
        limit !== 5 && (
          <button className="btn outlineBtn my-5" onClick={more}>
            Load more
          </button>
        )
      )}
      {data?.me && !entries.some((e) => e.userId === id) && (
        <div className="mine sticky-you">
          You · #{data.me.position} · {data.me.value} {daily ? "pts" : "XP"}
        </div>
      )}
    </div>
  );
}
