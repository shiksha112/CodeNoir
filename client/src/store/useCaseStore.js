import { create } from "zustand";
import { files } from "../api";
let request = 0;
export const useCaseStore = create((set) => ({
  load: async (id) => {
    const key = ++request;
    set({ id, data: null, error: null });
    try {
      const data = await files(id);
      if (key === request) set({ data });
    } catch (e) {
      if (key === request) set({ error: e.message });
    }
  },
}));
