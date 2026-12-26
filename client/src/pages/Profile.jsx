import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useProfile } from "../hooks/community";
import Loader from "../components/ui/Loader";
import Avatar from "../components/community/Avatar";
import Retry from "../components/community/Retry";
import EditProfile from "../components/community/EditProfile";
import SkillRadar from "../components/community/SkillRadar";
import BadgeGrid from "../components/community/BadgeGrid";
import History from "../components/community/History";
import Stats from "../components/community/Stats";
export default function Profile() {
  const { userId } = useParams(),
    r = useProfile(userId),
    p = r.data;
  const [editing, edit] = useState(false);
  if (r.error) return <Retry {...r} />;
  if (!p) return <Loader />;
  return (
    <section className="wrap profile py-12">
      <div className="kicker">Detective registry</div>
      <article className="id-card">
        <Avatar seed={p.avatarSeed} />
        <div>
          <small>
            {p.rank}
            {p.userId && " · Badge #" + p.userId.slice(-6).toUpperCase()}
          </small>
          <h1>{p.name}</h1>
          {p.stats && (
            <>
              <div>
                {p.xp} XP ·{" "}
                {p.xpToNext ? p.xpToNext + " to next rank" : "Top rank"}
              </div>
              <progress
                aria-label="Rank progress"
                value={p.xp}
                max={p.xp + p.xpToNext || 1}
              />
              <div>
                {p.streak} day streak · Best {p.longestStreak}
              </div>
              <small>Joined {new Date(p.joinedAt).toLocaleDateString()}</small>
            </>
          )}
        </div>
        {!userId && (
          <button className="btn" onClick={() => edit(true)}>
            Edit profile
          </button>
        )}
      </article>
      {!p.stats ? (
        <article className="panel">
          <h2>Private profile</h2>This detective keeps their case notes private.
        </article>
      ) : (
        <>
          <Stats stats={p.stats} />
          <div className="community-columns">
            <SkillRadar skills={p.skills} />
            <article className="panel">
              <h3>Topic mastery</h3>
              {p.topics.map((t) => (
                <div key={t.topic} className="mt-4">
                  <div className="flex justify-between">
                    {t.topic}
                    <span>
                      {t.earned} / {t.possible} ★
                    </span>
                  </div>
                  <progress
                    aria-label={t.topic}
                    value={t.earned}
                    max={t.possible}
                  />
                </div>
              ))}
            </article>
          </div>
          <h2>Badge case</h2>
          <BadgeGrid badges={p.badges} />
          <History {...p} />
          <h2>Recent cases</h2>
          {!p.recentCases.length && (
            <Link to="/cases">Open your first case →</Link>
          )}
          {p.recentCases.map((c, i) => (
            <div className="recent" key={i}>
              <strong>{c.title}</strong>
              <span>
                {"★".repeat(c.stars) || "Failed"} · {c.score} pts
              </span>
              <small>{new Date(c.date).toLocaleDateString()}</small>
              <Link className="text-amber" to={c.rewatchUrl}>
                Rewatch
              </Link>
            </div>
          ))}
        </>
      )}
      {editing && !userId && (
        <EditProfile profile={p} close={() => edit(false)} saved={r.retry} />
      )}
    </section>
  );
}
