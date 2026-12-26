import { useEffect, useState } from "react";
import { api } from "../../api";
export default function Offline() {
  const [lost, set] = useState(!navigator.onLine);
  useEffect(() => {
    const down = () => set(true),
      up = () => set(false);
    const interceptor = api.interceptors.response.use(
      (r) => {
        up();
        return r;
      },
      (e) => {
        if (!e.status) down();
        return Promise.reject(e);
      },
    );
    window.addEventListener("offline", down);
    window.addEventListener("online", up);
    return () => {
      api.interceptors.response.eject(interceptor);
      window.removeEventListener("offline", down);
      window.removeEventListener("online", up);
    };
  }, []);
  useEffect(() => {
    if (lost) {
      const timer = setInterval(
        () => api.get("/public/stats").catch(() => {}),
        10000,
      );
      return () => clearInterval(timer);
    }
  }, [lost]);
  return lost ? (
    <div role="alert" className="guestStrip">
      Lost contact with HQ. Retrying...
    </div>
  ) : null;
}
