import { useEffect } from "react";
import { play } from "../../services/audioService";
import { motion } from "framer-motion";
export default function Stamp({ children }) {
  useEffect(() => play("stamp"), []);
  return (
    <>
      {" "}
      <span className="sr-only">{children}</span>
      <motion.strong
        aria-hidden="true"
        initial={{ scale: 1.6, opacity: 0, rotate: -7 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", damping: 14 }}
        className="stamp"
      >
        {children}
      </motion.strong>
    </>
  );
}
