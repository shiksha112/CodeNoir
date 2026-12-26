import { ShieldCheck } from "lucide-react";
import { motion } from "framer-motion";
import Dialog from "../ui/Dialog";
export default function RankUpModal({ rank, close }) {
  return (
    <Dialog label="Promotion" close={close}>
      <motion.div
        initial={{ rotateY: 180 }}
        animate={{ rotateY: 0 }}
        transition={{ duration: 0.8 }}
      >
        <ShieldCheck size={80} className="text-amber" />
      </motion.div>
      <h2>Promoted to {rank}</h2>
      <p>The chief signed your papers. Wear the badge with pride.</p>
      <button className="btn" onClick={close}>
        Continue
      </button>
    </Dialog>
  );
}
