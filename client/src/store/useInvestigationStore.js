import { play } from "../services/audioService";
import { create } from "zustand";
import { game, files } from "../api";
import { useAuthStore } from "./useAuthStore";
const initial = {
  attempt: null,
  file: null,
  cache: {},
  hints: {},
  active: null,
  tab: "Evidence",
  busy: false,
  error: "",
  miss: 0,
  flash: 0,
};
let generation = 0;
export const useInvestigationStore = create((set, get) => ({
  ...initial,
  select: (tab) => set({ tab }),
  warn: () => {
    set({ flash: Date.now() });
    useAuthStore.getState().notify("Insufficient AP");
  },
  load: async (id, mode) => {
    const token = ++generation;
    set({ ...initial, id, mode, busy: true });
    try {
      const file = await files(id, mode);
      const attempt = await game(id, "start", { mode });
      const hints = Object.fromEntries(
        await Promise.all(
          attempt.hintsUsed.map(async (k) => [
            k,
            (await game(id, "clues/" + k + "/hint", {}, mode)).hint,
          ]),
        ),
      );
      if (token === generation) set({ file, attempt, hints, busy: false });
    } catch (e) {
      if (token === generation) set({ error: e.message, busy: false });
    }
  },
  send: async (action, body = {}, key = get().active) => {
    const { id, busy, cache, mode } = get();
    if (busy) return;
    if (action === "inspect" && cache[key]) {
      set({ active: key, tab: "Clue", miss: 0 });
      return;
    }
    const token = generation;
    set({ busy: true });
    try {
      const result = await game(
        id,
        action === "accuse" ? action : "clues/" + key + "/" + action,
        body,
        mode,
      );
      if (token !== generation) return;
      if (action === "inspect") {
        play("paper");
        if (
          get().attempt.clues.find((c) => c.id === key)?.state === "available"
        )
          play("pin");
      }
      if (action === "hint") play("paper");
      if (action === "answer" || action === "accuse")
        play(
          result.correct || result.outcome === "solved" ? "success" : "error",
        );
      if (result.outcome) {
        set({ attempt: null });
        await useAuthStore.getState().restore();
        return result;
      }
      const attempt = await game(id, "attempt", undefined, mode);
      if (token !== generation) return;
      set({ attempt });
      if (action === "inspect")
        set({
          active: key,
          tab: "Clue",
          cache: { ...cache, [key]: result },
          miss: 0,
        });
      if (action === "hint")
        set({ hints: { ...get().hints, [key]: result.hint } });
      if (action === "answer") {
        set({ miss: result.correct ? 0 : Date.now() });
        if (!result.correct)
          useAuthStore.getState().notify("That doesn't hold up, detective");
      }
      return result;
    } catch (e) {
      useAuthStore.getState().notify(e.message);
      if (e.status === 409 || !e.status) {
        try {
          set({ attempt: await game(id, "attempt", undefined, mode) });
        } catch {
          set({ error: "Investigation interrupted. Return to the briefing." });
        }
      }
    } finally {
      if (token === generation) set({ busy: false });
    }
  },
}));
