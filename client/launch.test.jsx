// @vitest-environment jsdom
import { test, expect, vi, afterEach, beforeEach } from "vitest";
import {
  screen,
  render,
  cleanup,
  fireEvent,
  waitFor,
  renderHook,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { configure, gesture, useSound } from "./src/services/audioService";
import FxProvider, { resolveFx } from "./src/components/FxProvider";
import { useAuthStore } from "./src/store/useAuthStore";
import { GuestBanner } from "./src/components/Guest";
import Settings from "./src/pages/Settings";
import CoachMarks from "./src/components/game/CoachMarks";
import { MiniCase } from "./src/components/landing/Story";
import Landing from "./src/pages/Landing";
import { api } from "./src/api";
vi.mock("./src/api", () => ({
  api: {
    get: vi.fn(async () => ({ leaderboardVisible: true })),
    patch: vi.fn(async () => ({})),
  },
}));
const mount = (child) => render(<MemoryRouter>{child}</MemoryRouter>);
const click = (name) => fireEvent.click(screen.getByRole("button", { name }));
beforeEach(() => {
  useAuthStore.setState({ user: { id: "1", name: "Test", isGuest: false } });
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
test("audio is optional and gesture gated, with master gain and throttled ticks", () => {
  configure({ mute: false });
  expect(() => gesture()).not.toThrow();
  const start = vi.fn(),
    gain = {
      value: 0,
      setValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    };
  const unit = {
    gain,
    frequency: {},
    start,
    stop: vi.fn(),
    connect() {
      return unit;
    },
  };
  const ctx = vi.fn(function () {
    return {
      createGain: () => unit,
      createOscillator: () => unit,
      resume: vi.fn(),
      suspend: vi.fn(),
      currentTime: 0,
    };
  });
  vi.stubGlobal("AudioContext", ctx);
  const { result } = renderHook(useSound);
  configure({ volume: 0.6, mute: false });
  expect(ctx).not.toHaveBeenCalled();
  gesture();
  expect(ctx).toHaveBeenCalledOnce();
  expect(gain.value).toBe(0.6);
  for (let i = 0; i < 3; i++) result.current.play("typeTick");
  expect(start).toHaveBeenCalledOnce();
  configure({ mute: true });
  expect(gain.value).toBe(0);
});
test.each([
  ["auto", false, 4, false, "reduced"],
  ["full", true, 8, false, "reduced"],
  ["full", false, 2, false, "full"],
  ["auto", false, 8, true, "off"],
])("effects %s %s %s %s", (a, b, c, d, result) =>
  expect(resolveFx(a, b, c, d)).toBe(result),
);
test("settings saves display, validates changes and guards deletion", async () => {
  mount(
    <FxProvider>
      <Settings />
    </FxProvider>,
  );
  fireEvent.change(screen.getByLabelText("Animations"), {
    target: { value: "full" },
  });
  await waitFor(() => expect(api.patch).toHaveBeenCalled());
  for (const name of ["Current password", "New password"])
    fireEvent.change(screen.getByLabelText(name), {
      target: { value: "same-long-password" },
    });
  click("Change password");
  expect(screen.getByRole("alert").textContent).toContain("different");
  const del = screen.getByText("Permanently delete account");
  expect(del.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Type DELETE to confirm"), {
    target: { value: "DELETE" },
  });
  expect(del.disabled).toBe(false);
});
test("coach moves focus, goes back and allows skip or escape", () => {
  const finish = vi.fn();
  mount(<CoachMarks finish={finish} />);
  click("Next");
  expect(screen.getByText("Evidence wall")).toBeTruthy();
  click("Back");
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Tab" });
  expect(document.activeElement.textContent).toBe("Skip");
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  click("Skip");
  expect(finish).toHaveBeenCalledTimes(2);
});
test("guest upgrade dialog", () => {
  useAuthStore.setState({ user: { isGuest: true } });
  mount(<GuestBanner />);
  click("Create an account");
  expect(screen.getByLabelText("Email")).toBeTruthy();
  click("Cancel");
  expect(screen.queryByRole("dialog")).toBeNull();
});
test("demo is local and gives feedback", () => {
  mount(<MiniCase />);
  click("Open sealed envelope");
  click("4");
  expect(screen.getByText("Look again")).toBeTruthy();
  click("9");
  expect(screen.getByText("Verified")).toBeTruthy();
});
test("landing defers below-fold content", async () => {
  let observe;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(fn) {
        observe = fn;
      }
      observe() {}
      disconnect() {}
    },
  );
  api.get.mockResolvedValue([]);
  mount(<Landing />);
  expect(screen.queryByText("Solve one in 60 seconds")).toBeNull();
  const { act } = await import("@testing-library/react");
  await act(async () =>
    observe([{ target: document.body, isIntersecting: true }]),
  );
  expect(await screen.findByText("Solve one in 60 seconds")).toBeTruthy();
});
