import { motion } from "framer-motion";
import { useEffect } from "react";
export function useDocumentTitle() {
  useEffect(() => {
    const update = () => {
      const h = document.querySelector("main h1");
      if (!h) return;
      const title =
        h.querySelector("[aria-label]")?.getAttribute("aria-label") ||
        h.querySelector(".stamp")?.textContent ||
        h.textContent;
      document
        .querySelector("link[rel=canonical]")
        ?.setAttribute("href", location.origin + location.pathname);
      document.title = title + " | CodeNoir";
      const robots = document.querySelector("meta[name=robots]");
      if (robots)
        robots.content = [
          "/",
          "/privacy",
          "/credits",
          "/terms",
          "/login",
          "/register",
        ].includes(location.pathname)
          ? "index,follow"
          : "noindex,nofollow";
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
      observer.disconnect();
    };
    const observer = new MutationObserver(update);
    observer.observe(document.body, { childList: true, subtree: true });
    update();
    return () => observer.disconnect();
  }, []);
}
export default function PageTransition({ children }) {
  useDocumentTitle();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <motion.main
      id="content"
      tabIndex={-1}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.2 }}
    >
      {children}
    </motion.main>
  );
}
