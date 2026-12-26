import { useEffect, useState, useCallback } from "react";
import { api } from "../api";
export function useResource(path) {
  const [request, set] = useState({}),
    [version, reload] = useState(0);
  const retry = useCallback(() => reload((n) => n + 1), []);
  useEffect(() => {
    let alive = true;
    set({ path });
    api
      .get(path)
      .then((data) => {
        if (alive) set({ data, path });
      })
      .catch((e) => {
        if (alive) set({ error: e.message, path });
      });
    return () => {
      alive = false;
    };
  }, [path, version]);
  return { ...(path === request.path ? request : {}), retry };
}
export function useDaily() {
  const result = useResource("/daily");
  const reset = result.data?.resetsAt,
    serverTime = result.data?.serverTime,
    retry = result.retry;
  const [seconds, set] = useState(0);
  useEffect(() => {
    if (!reset) return;
    const target =
      performance.now() + Date.parse(reset) - Date.parse(serverTime);
    function tick() {
      const s = Math.max(0, Math.ceil((target - performance.now()) / 1000));
      set(s);
      if (!s) retry();
    }
    tick();
    const timer = setInterval(tick, 1000);
    function resume() {
      if (!document.hidden) retry();
    }
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
    };
  }, [reset, serverTime, retry]);
  return {
    ...result,
    countdown: [
      Math.floor(seconds / 3600),
      Math.floor(seconds / 60) % 60,
      seconds % 60,
    ]
      .map((n) => String(n).padStart(2, "0"))
      .join(":"),
  };
}
export const useProfile = (id) =>
  useResource("/users/" + encodeURIComponent(id || "me") + "/profile");
export function useLeaderboard(type, limit) {
  const [page, setPage] = useState(1),
    [past, save] = useState([]);
  const state = useResource(
    "/leaderboard?type=" + type + "&page=" + page + "&limit=" + limit,
  );
  return {
    ...state,
    entries: [...past, ...(state.data?.entries || [])],
    more: () => {
      save([...past, ...state.data.entries]);
      setPage(page + 1);
    },
  };
}
