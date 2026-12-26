// @vitest-environment jsdom
import { test, expect, vi, afterEach } from "vitest";
import { renderHook, act, cleanup } from "@testing-library/react";
import { useDaily } from "./src/hooks/community";
import { api } from "./src/api";
vi.mock("./src/api", () => ({ api: { get: vi.fn() } }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
test("Hub refetches at IST midnight and after a suspended tab returns", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "performance"] });
  const before = {
    dateKey: "2026-12-16",
    serverTime: "2026-12-16T18:29:59Z",
    resetsAt: "2026-12-16T18:30:00Z",
    status: "solved",
  };
  const next = {
    dateKey: "2026-12-17",
    serverTime: before.resetsAt,
    resetsAt: "2026-12-17T18:30:00Z",
    status: "new",
  };
  api.get.mockResolvedValueOnce(before).mockResolvedValue(next);
  const { result } = renderHook(() => useDaily());
  await act(async () => {});
  expect(result.current.countdown).toBe("00:00:01");
  expect(result.current.data.status).toBe("solved");
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });
  expect(result.current.data.dateKey).toBe(next.dateKey);
  expect(result.current.data.status).toBe("new");
  expect(result.current.countdown).toBe("24:00:00");
  expect(api.get).toHaveBeenCalledTimes(2);
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(api.get).toHaveBeenCalledTimes(3);
  expect(api.get).toHaveBeenLastCalledWith("/daily");
});
