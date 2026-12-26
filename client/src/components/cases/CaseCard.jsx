import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import DifficultyBadge from "./DifficultyBadge";
import Stamp from "../ui/Stamp";
export default function CaseCard({ file, index = 0, xp = 0 }) {
  const Tag = file.locked ? "div" : Link;
  return (
    <motion.article
      className="flex flex-col"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.09 }}
    >
      <Tag
        {...(!file.locked ? { to: "/cases/" + file.caseId } : {})}
        className="panel block relative grow"
      >
        <div className="flex justify-between items-center">
          <DifficultyBadge file={file} />
          <b className="text-amber">+{file.xpReward} XP</b>
        </div>
        {file.isTutorial && !file.bestStars && (
          <strong className="badge text-amber">Start here</strong>
        )}
        <h3>
          {file.title} <ArrowUpRight className="inline" />
        </h3>
        <p>{file.tagline}</p>
        {file.status && (
          <span className="badge mt-4">
            {file.status === "in_progress"
              ? "In Progress · Resume →"
              : file.bestStars
                ? "Solved " + "★".repeat(file.bestStars)
                : file.status === "failed"
                  ? "Failed"
                  : "New"}
          </span>
        )}
        <div className="serial mt-5">
          {file.caseId} {file.clueCount && " / " + file.clueCount + " clues"}
        </div>
        {file.locked && (
          <div className="mt-4 flex flex-wrap gap-4 items-center">
            <Stamp>Locked</Stamp>
            <strong>
              Reach {file.unlockRank}: {Math.max(0, file.unlockXP - xp)} XP to
              go
            </strong>
          </div>
        )}
      </Tag>
      {file.canRewatch && !file.locked && (
        <Link
          className="text-amber text-sm block mt-3"
          to={"/cases/" + file.caseId + "/replay"}
        >
          Rewatch Reenactment
        </Link>
      )}
    </motion.article>
  );
}
