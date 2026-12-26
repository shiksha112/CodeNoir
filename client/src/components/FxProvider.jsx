import { createContext, useContext, useEffect, useState, useRef } from "react";
import { MotionConfig } from "framer-motion";
import { defaults, configure, gesture, play } from "../services/audioService";
import { useAuthStore } from "../store/useAuthStore";
import { api } from "../api";
const initial = { sound: defaults, fx: "auto", codeFontSize: "M" };
const Context = createContext({ settings: initial, fxLevel: "full" });
export const useFx = () => useContext(Context);
export function resolveFx(mode, reduced, cores, hidden) {
  return hidden
    ? "off"
    : reduced || mode === "reduced" || (mode === "auto" && cores <= 4)
      ? "reduced"
      : "full";
}
function read() {
  try {
    return JSON.parse(localStorage.getItem("preferences")) || initial;
  } catch {
    return initial;
  }
}
export default function FxProvider({ children }) {
  const { user, notify } = useAuthStore(),
    [settings, set] = useState(read),
    [level, change] = useState(() =>
      resolveFx(
        settings.fx,
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
        navigator.hardwareConcurrency,
        document.hidden,
      ),
    ),
    queue = useRef(Promise.resolve());
  useEffect(() => {
    if (user?.settings?.fx) set(user.settings);
  }, [user?.id]);
  function update(delta) {
    const next = { ...settings, ...delta };
    set(next);
    configure(next.sound);
    gesture();
    if (user)
      queue.current = queue.current
        .then(() => api.patch("/users/me/settings", { settings: next }))
        .catch(() => notify("Settings saved on this device only."));
  }
  useEffect(() => {
    try {
      localStorage.setItem("preferences", JSON.stringify(settings));
    } catch {
      /* Private browsing */
    }
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const refresh = () => {
      const fx = resolveFx(
        settings.fx,
        mq?.matches,
        navigator.hardwareConcurrency,
        document.hidden,
      );
      document.documentElement.dataset.fx = fx;
      document.documentElement.dataset.font = settings.codeFontSize;
      change(fx);
      configure(settings.sound);
    };
    refresh();
    const click = (e) => {
      gesture();
      if (e.target.closest?.("a,button")) play("click");
    };
    document.addEventListener("click", click, true);
    document.addEventListener("keydown", gesture);
    document.addEventListener("visibilitychange", refresh);
    mq?.addEventListener?.("change", refresh);
    return () => {
      document.removeEventListener("click", click, true);
      document.removeEventListener("keydown", gesture);
      document.removeEventListener("visibilitychange", refresh);
      mq?.removeEventListener?.("change", refresh);
    };
  }, [settings]);
  return (
    <Context.Provider value={{ settings, update, fxLevel: level }}>
      <MotionConfig reducedMotion={level === "full" ? "never" : "always"}>
        {children}
      </MotionConfig>
    </Context.Provider>
  );
}
