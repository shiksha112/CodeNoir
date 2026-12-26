import axios from "axios";
export const api = axios.create({
  baseURL: "/api",
  xsrfCookieName: "csrf",
  xsrfHeaderName: "X-CSRF-Token",
  withCredentials: true,
  timeout: 12000,
});
api.interceptors.response.use(
  (r) => r.data.data,
  (e) =>
    Promise.reject(
      Object.assign(
        new Error(e.response?.data?.message || "Bureau offline. Please retry."),
        { status: e.response?.status, board: e.response?.data?.board },
      ),
    ),
);
export const game = (id, path, body, mode) =>
  api({
    url: "/cases/" + encodeURIComponent(id) + "/" + path,
    params: mode && path !== "start" ? { mode } : undefined,
    method: body ? "post" : "get",
    data: body,
  });
export const session = () => api.get("/auth/me?probe=1");
export const authenticate = (action, data) => api.post("/auth/" + action, data);
export const files = (id, mode) =>
  api.get("/cases" + (id ? "/" + encodeURIComponent(id) : ""), {
    params: { mode },
  });
