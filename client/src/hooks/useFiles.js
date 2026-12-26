import { useEffect } from "react";
import { useCaseStore } from "../store/useCaseStore";
export default function useFiles(id) {
  const state = useCaseStore();
  useEffect(() => {
    state.load(id);
  }, [id, state.load]);
  return state.id === id ? state : {};
}
