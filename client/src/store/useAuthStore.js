import { create } from "zustand";
import { api, session, authenticate } from "../api";
export const useAuthStore = create((set) => ({
  user: null,
  busy: true,
  notice: "",
  notify: (notice) => set({ notice }),
  onboard: async (flags) => {
    try {
      const onboarding = await api.patch("/users/me/onboarding", flags);
      set((s) => ({ user: { ...s.user, onboarding } }));
      return true;
    } catch (e) {
      set({ notice: e.message });
      return false;
    }
  },
  restore: async () => {
    try {
      set({ user: await session() });
    } catch {
      set({ user: null });
    } finally {
      set({ busy: false });
    }
  },
  submit: async (action, data) => {
    const user = await authenticate(action, data);
    set({ user: user || null, notice: user ? "Access granted" : "Signed out" });
  },
}));
