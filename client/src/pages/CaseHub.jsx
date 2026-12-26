import { useState } from "react";
import DailyBanner from "../components/community/DailyBanner";
import { Flame } from "lucide-react";
import useFiles from "../hooks/useFiles";
import { useAuthStore } from "../store/useAuthStore";
import Badge from "../components/ui/Badge";
import Loader from "../components/ui/Loader";
import CaseCard from "../components/cases/CaseCard";
export function CasebookProgress({ files }) {
  const book = files.filter((f) => !f.isTutorial),
    n = book.length,
    solved = book.filter((f) => f.bestStars > 0).length;
  return (
    <div className="flex items-center gap-3">
      <svg
        width="54"
        height="54"
        viewBox="0 0 54 54"
        aria-hidden="true"
        fill="none"
        strokeWidth="5"
      >
        <circle cx="27" cy="27" r="22" stroke="currentColor" opacity=".18" />
        <circle
          cx="27"
          cy="27"
          r="22"
          stroke="currentColor"
          className="text-amber"
          transform="rotate(-90 27 27)"
          pathLength="100"
          strokeDasharray={(100 * solved) / (n || 1) + " 100"}
        />
      </svg>
      <div>
        <strong>
          Casebook · {solved} / {n} solved
        </strong>
        <br />
        Stars {book.reduce((sum, f) => sum + (f.bestStars || 0), 0)} / {3 * n}
      </div>
    </div>
  );
}
export default function CaseHub() {
  const { onboard, user } = useAuthStore();
  const { rank, xp, streak, xpToNext } = useAuthStore((s) => s.user),
    { data, error } = useFiles();
  const [filters, set] = useState({ topic: "All", difficulty: "All" }),
    [query, search] = useState("");
  const next = { Rookie: 300, Detective: 800, Inspector: 1500 }[rank];
  const matches = data?.filter(
    (c) =>
      Object.entries(filters).every(([k, v]) => v === "All" || c[k] === v) &&
      [c.title, c.caseId, c.topic]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <section className="wrap py-14">
      <h1>Case Board</h1>
      {!user.onboarding?.welcomeDismissed &&
        !user.solvedCases.includes("case-000") && (
          <aside className="panel mb-5">
            <h2>Welcome to the bureau</h2>
            <p>
              Training Day gives you free hints and time to explore. Every open
              file is yours to investigate.
            </p>
            <button
              className="underline"
              onClick={() => onboard({ welcomeDismissed: true })}
            >
              Dismiss welcome
            </button>
          </aside>
        )}
      <DailyBanner />
      <div className="panel stats-strip">
        {data && <CasebookProgress files={data} />}
        <Badge>{rank}</Badge>
        <span>{xpToNext ? xpToNext + " XP to next rank" : "Top rank"}</span>
        <progress
          aria-label="Rank progress"
          className="accent-yellow-500 grow"
          value={next ? xp : 1}
          max={next || 1}
        />
        <span>
          <Flame size={16} className="inline text-amber" /> {streak} day streak
        </span>
      </div>
      <input
        className="my-6"
        type="search"
        placeholder="Search cases…"
        aria-label="Search cases"
        onChange={(e) => search(e.target.value)}
      />
      {data &&
        Object.keys(filters).map((k) => (
          <div key={k} className="flex items-center gap-2 mb-4 flex-wrap">
            <span className="capitalize w-24">{k}</span>
            {["All", ...new Set(data.map((c) => c[k]))].map((v) => (
              <button
                className="chip"
                aria-pressed={filters[k] === v}
                key={v}
                onClick={() => set({ ...filters, [k]: v })}
              >
                {v}
              </button>
            ))}
          </div>
        ))}
      {error ||
        (!matches ? (
          <Loader />
        ) : matches.length ? (
          ["Training", "Rookie", "Detective", "Inspector", "Chief"].map(
            (group) => {
              const rows = matches.filter(
                (f) => (f.isTutorial ? "Training" : f.unlockRank) === group,
              );
              return rows.length ? (
                <section key={group} className="mt-8">
                  <h2>{group}</h2>
                  <div className="grid md:grid-cols-2 gap-6">
                    {rows.map((file, index) => (
                      <CaseCard key={file.caseId} {...{ file, index, xp }} />
                    ))}
                  </div>
                </section>
              ) : null;
            },
          )
        ) : (
          "No matching cases."
        ))}
    </section>
  );
}
