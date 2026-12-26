import {
  FolderCheck,
  Eye,
  ShieldCheck,
  Timer,
  Search,
  RotateCcw,
  Newspaper,
  Star,
  Archive,
  Flame,
  Award,
  BookOpen,
  Lock,
} from "lucide-react";
import { motion } from "framer-motion";
import { useState } from "react";
import Dialog from "../ui/Dialog";
import Stamp from "../ui/Stamp";
const icons = {
  FolderCheck,
  Eye,
  ShieldCheck,
  Timer,
  Search,
  RotateCcw,
  Newspaper,
  Star,
  Archive,
  Flame,
  Award,
  BookOpen,
};
function Pin({ badge: b, earned }) {
  const Icon = earned ? icons[b.icon] || Award : Lock;
  return (
    <span className={"pin-medal " + (earned ? b.rarity : "unearned")}>
      <Icon size={30} />
    </span>
  );
}
export default function BadgeGrid({ badges }) {
  return (
    <div className="badges">
      {badges.map((b) => (
        <div
          key={b.key}
          tabIndex={0}
          className="medal"
          aria-label={b.earnedAt ? b.name : b.hint}
        >
          <Pin badge={b} earned={b.earnedAt} />
          {b.earnedAt ? (
            <>
              <strong>{b.name}</strong>
              <small>
                {b.rarity} · {new Date(b.earnedAt).toLocaleDateString()}
              </small>
            </>
          ) : (
            <small>Locked</small>
          )}
          <span role="tooltip">{b.earnedAt ? b.description : b.hint}</span>
        </div>
      ))}
    </div>
  );
}
export function BadgeUnlock({ badges, close }) {
  const [n, set] = useState(0),
    b = badges[n];
  return (
    <Dialog label="Badge unlocked" close={close}>
      <div aria-live="polite" className="text-center">
        <motion.div
          key={b.key}
          initial={{ x: 35, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
        >
          <Stamp>Badge unlocked</Stamp>
          <div className="mt-8">
            <Pin badge={b} earned />
          </div>
          <h3>{b.name}</h3>
          <p>{b.description}</p>
        </motion.div>
        <button className="underline" onClick={close}>
          Dismiss
        </button>
        <button
          className="btn"
          onClick={() => (n + 1 === badges.length ? close() : set(n + 1))}
        >
          {n + 1 === badges.length ? "Done" : "Next badge"} · {n + 1}/
          {badges.length}
        </button>
      </div>
    </Dialog>
  );
}
