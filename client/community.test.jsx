// @vitest-environment jsdom
import { test, expect, vi, afterEach } from "vitest";
import { render, cleanup, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import DailyBanner from "./src/components/community/DailyBanner";
import Leaderboard from "./src/pages/Leaderboard";
import BadgeGrid from "./src/components/community/BadgeGrid";
import SkillRadar from "./src/components/community/SkillRadar";
import EditProfile from "./src/components/community/EditProfile";
import MapView from "./src/components/replayer/structures/MapView";
import { useDaily, useLeaderboard } from "./src/hooks/community";
import { useAuthStore } from "./src/store/useAuthStore";
vi.mock("./src/hooks/community", () => ({
  useDaily: vi.fn(),
  useLeaderboard: vi.fn(),
  useResource: vi.fn(),
}));
afterEach(() => {
  cleanup();
  useAuthStore.setState({ user: null });
});
const mount = (component) =>
  render(
    <MemoryRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      {component}
    </MemoryRouter>,
  );
test.each([
  ["new", "Open Case"],
  ["failed", "Retry"],
  ["in_progress", "Resume"],
  ["solved", /Solved ★★ · #7/],
])("Daily %s", (status, text) => {
  useAuthStore.setState({ user: { isGuest: false } });
  useDaily.mockReturnValue({
    data: {
      status,
      case: { title: "File 5", caseId: "five" },
      myResult: status === "solved" ? { stars: 2, rank: 7 } : null,
      playersSolved: 2,
    },
    countdown: "01:02:03",
  });
  mount(<DailyBanner />);
  expect(screen.getByText(text)).toBeTruthy();
  expect(screen.getByText("01:02:03")).toBeTruthy();
});
test.each(["new", "in_progress", "failed", "solved"])(
  "guest Daily %s stays unranked without a bonus or rank placeholder",
  (status) => {
    useAuthStore.setState({ user: { isGuest: true } });
    useDaily.mockReturnValue({
      data: {
        status,
        case: { caseId: "five", xpReward: 321 },
        myResult: { stars: 2, rank: null },
        playersSolved: 2,
      },
      countdown: "01:02:03",
    });
    const { container } = mount(<DailyBanner />);
    expect(container.textContent).toContain("Unranked");
    expect(container.textContent).not.toMatch(/#|\+50|bonus|Retry/);
    if (status === "failed")
      expect(screen.getByRole("link", { name: "Practice" })).toBeTruthy();
  },
);
test("podium, URL tabs and off-page player", () => {
  const entries = [1, 2, 3, 4].map((i) => ({
    name: "Player " + i,
    userId: String(i),
    position: i,
    avatarSeed: "user" + i,
    value: 900,
    rank: "Rookie",
  }));
  useLeaderboard.mockReturnValue({
    data: { entries, me: { position: 26, value: 450 }, total: 26 },
    entries,
  });
  const { container } = mount(<Leaderboard />);
  expect(container.querySelectorAll(".podium a")).toHaveLength(3);
  expect(screen.getByText(/You · #26/)).toBeTruthy();
  fireEvent.click(screen.getByText("This Week"));
  expect(useLeaderboard).toHaveBeenLastCalledWith("weekly", 50);
  fireEvent.click(screen.getByText("All-Time"));
  expect(useLeaderboard).toHaveBeenLastCalledWith("alltime", 50);
});
test("pins hide unearned names and expose hints", () => {
  render(
    <BadgeGrid
      badges={[
        { key: "a", name: "Earned pin", earnedAt: "2026-01-01", icon: "Award" },
        { key: "b", name: "Secret", hint: "Look closer" },
      ]}
    />,
  );
  expect(screen.getByText("Earned pin")).toBeTruthy();
  expect(screen.queryByText("Secret")).toBeNull();
  expect(screen.getByLabelText("Look closer").tabIndex).toBe(0);
});
test("skill chart has text values", () => {
  render(
    <SkillRadar
      skills={["Output Prediction", "Debugging", "Logical Deduction"].map(
        (label, i) => ({ label, score: 50 * i }),
      )}
    />,
  );
  expect(screen.getByRole("img").getAttribute("aria-label")).toContain(
    "Debugging 50%",
  );
  expect(screen.getByText("100%")).toBeTruthy();
});
test("map row enters on put and highlights lookup", () => {
  const table = (items) => (
    <MapView structure={{ items, highlight: { key: 17 } }} suspects={[]} />
  );
  const r = render(table([]));
  r.rerender(table([{ key: 17, value: "Ivy" }]));
  const row = screen.getByText("Ivy").closest("tr");
  expect(row.className).toBe("lit");
  expect(row.style.transform).toContain("24px");
});
test("profile form rejects blank names and picks portraits", () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = vi.fn();
  render(
    <EditProfile
      profile={{
        name: "A",
        avatarSeeds: ["one", "two"],
        avatarSeed: "one",
        leaderboardVisible: true,
      }}
    />,
  );
  fireEvent.click(screen.getByLabelText("Portrait 2"));
  expect(screen.getByLabelText("Portrait 2").getAttribute("aria-pressed")).toBe(
    "true",
  );
  fireEvent.click(screen.getByText("Save profile"));
  expect(screen.getByRole("alert")).toBeTruthy();
});
