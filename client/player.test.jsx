// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { test, expect, afterEach, vi } from "vitest";
import {
  render,
  screen,
  cleanup,
  fireEvent,
  act,
} from "@testing-library/react";
import TraceReplayer from "./src/components/replayer/TraceReplayer";
import {
  initial,
  reducePlayer,
} from "./src/components/replayer/useTracePlayer";
const file = JSON.parse(readFileSync("../server/seed/cases/case-001.json"));
const { steps } = file.replay;
const click = (name) => fireEvent.click(screen.getByRole("button", { name }));
const key = (key) => fireEvent.keyDown(window, { key });
function mount() {
  return render(
    <TraceReplayer replay={file.replay} suspects={file.suspects} />,
  );
}
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
test("boundaries, keys and playback speed", () => {
  const run = (type, s = initial, extra = {}) =>
    reducePlayer(s, { type, ...extra }, steps);
  expect(run("PREV")).toEqual(initial);
  expect(run("GOTO", initial, { index: -1 })).toEqual(initial);
  expect(run("GOTO", initial, { index: 99 }).index).toBe(13);
  expect(run("NEXT", { ...initial, index: 12, playing: true })).toMatchObject({
    index: 13,
    playing: false,
  });
  expect(run("NEXT_KEY").index).toBe(8);
  expect(run("NEXT_KEY", run("NEXT_KEY")).index).toBe(13);
  expect(run("SET_SPEED", initial, { speed: 2 }).speed).toBe(2);
  expect(run("SET_SPEED", initial, { speed: 3 }).speed).toBe(1);
});
test("scrub, step, variables, highlight and scene", () => {
  const { container } = mount();
  const active = () => container.querySelector(".running").dataset.line;
  expect(active()).toBe("4");
  expect(screen.getByText(/Step 1 \/ 14/)).toBeTruthy();
  click("Next step");
  expect(active()).toBe("5");
  click("Previous step");
  expect(active()).toBe("4");
  key("ArrowRight");
  expect(active()).toBe("5");
  key("ArrowLeft");
  expect(active()).toBe("4");
  for (const s of steps) {
    fireEvent.change(screen.getByRole("slider"), {
      target: { value: String(s.step) },
    });
    expect(active()).toBe(String(s.line));
  }
  key("k");
  expect(screen.getByText("deletedBy", { selector: "th" })).toBeTruthy();
  key("ArrowLeft");
  expect(container.querySelector("del").textContent).toContain("Noel");
  key("Home");
  expect(active()).toBe("4");
  key("End");
  expect(active()).toBe("17");
  click("Crime scene");
  key("Home");
  key("ArrowRight");
  expect(container.querySelector(".actors img")).toBeTruthy();
});
test("predict before removal and print", () => {
  mount();
  click("Predict Mode");
  click("Jump to step 5");
  click("Next step");
  click("Ava Shaw");
  expect(screen.getByText(/Incorrect/)).toBeTruthy();
  click("Continue");
  click("Next step");
  click("Noel Hart");
  expect(screen.getByText(/Correct/)).toBeTruthy();
  click("Continue");
  expect(screen.getByText(/Step 7 \/ 14/)).toBeTruthy();
});
test("autoplay schedules once per speed and pauses", () => {
  vi.useFakeTimers();
  mount();
  key("]");
  key(" ");
  act(() => vi.advanceTimersByTime(600));
  expect(screen.getByText(/Step 2 \/ 14/)).toBeTruthy();
  key(" ");
  act(() => vi.advanceTimersByTime(2500));
  expect(screen.getByText(/Step 2 \/ 14/)).toBeTruthy();
});
