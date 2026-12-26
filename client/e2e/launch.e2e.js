import { test as base, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { fork } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { readFileSync, mkdirSync } from "node:fs";
const test = base.extend({
  site: async ({ page }, use) => {
    const child = fork("../server/preview.js", [], {
      stdio: ["ignore", "ignore", "inherit", "ipc"],
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text());
    });
    try {
      const [url] = await once(child, "message", {
        signal: AbortSignal.timeout(60000),
      });
      await use(url);
      expect(errors).toEqual([]);
    } finally {
      if (child.connected) {
        child.send("stop");
        await once(child, "exit");
      }
    }
  },
});
const button = (page, name) => page.getByRole("button", { name, exact: true });
const press = async (loc) => {
  await expect(loc).toBeEnabled();
  await loc.focus();
  await loc.press("Enter");
};
async function register(page, site) {
  await page.goto(site + "register");
  await page.fill("[name=name]", "Morgan Bell");
  await page.fill("[name=email]", randomUUID() + "@example.org");
  await page.fill("[name=password]", "Demo-pass-891");
  await button(page, "Register").click();
  await page.locator(".dispatch").waitFor();
}
async function scan(page, label) {
  await page.locator("h1").first().waitFor();
  await page.waitForTimeout(350);
  const result = await new AxeBuilder({ page }).analyze();
  const issues = result.violations
    .filter((v) => ["critical", "serious"].includes(v.impact))
    .map((v) => [
      v.id,
      v.nodes.slice(0, 3).map((n) => n.target),
      v.nodes[0].failureSummary?.slice(0, 180),
    ]);
  if (issues.length) console.info("AXE", label, JSON.stringify(issues));
  expect.soft(issues, label).toEqual([]);
}
async function shot(page, info, label) {
  const mobile = info.project.name === "mobile";
  if (mobile && !["landing", "board", "profile"].includes(label)) return;
  if (!mobile && label === "profile") return;
  await page.locator(".toast").waitFor({ state: "hidden" });
  if (label === "board")
    await page.locator(".cork").evaluate((el) => el.scrollTo(0, 0));
  mkdirSync("../docs/screenshots", { recursive: true });
  await page.screenshot({
    path: "../docs/screenshots/" + label + (mobile ? "-mobile" : "") + ".png",
  });
}
async function solve(page, training) {
  const mobile = page.viewportSize().width < 950;
  for (const i of training ? [0, 1, 2] : [0, 1, 2, 3]) {
    await press(page.locator(".pin").nth(i));
    await press(button(page, "Inspect"));
    await page.locator(".sheet.verified").waitFor({ state: "hidden" });
    await page.locator("dialog").waitFor({ state: "hidden" });
    await page.locator(".terminal:visible").first().waitFor();
    const bug = i === (training ? 1 : 2);
    if (bug) await press(button(page, training ? "Line 8" : "Line 9"));
    if (i === (training ? 2 : 3))
      await press(
        page.locator(".sheet .portraits button").nth(training ? 1 : 2),
      );
    else
      await press(
        page.locator(".choices button").nth(bug ? 1 : training ? 2 : 3),
      );
    await press(button(page, "Submit Finding"));
    await page.locator(".sheet.verified:visible").waitFor();
    if (mobile) await press(button(page, "Evidence"));
  }
}
async function accuse(page, i) {
  await press(button(page, "Accuse"));
  await press(page.locator("dialog .portraits button").nth(i));
  await press(button(page, "File warrant"));
  await press(button(page, "Confirm accusation"));
  await page.locator(".receipt").waitFor();
}
test("guest walkthrough Training Day", async ({ page, site }, info) => {
  await page.goto(site);
  await page.locator(".hero").waitFor();
  await page.evaluate(() => document.fonts.ready);
  await scan(page, "landing");
  await shot(page, info, "landing");
  await page.goto(site + "login");
  await scan(page, "login");
  await press(button(page, "Try as Guest"));
  await page.locator(".dispatch").waitFor();
  await scan(page, "hub");
  await shot(page, info, "hub");
  await press(page.locator('article a[href="/cases/case-000"]'));
  await page.locator(".photo").first().waitFor();
  await scan(page, "briefing");
  await press(page.getByText("Begin Investigation"));
  await page.locator(".coach").waitFor();
  for (let i = 0; i < 6; i++) await press(button(page, "Next"));
  await press(button(page, "Finish"));
  await scan(page, "desk");
  await solve(page, true);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await shot(page, info, "investigation");
  await press(button(page, "Evidence board"));
  for (const n of ["Leo Moss", "A stuck tray", "Check the statements"])
    await press(button(page, "+ " + n));
  const pins = page.locator(".slip button:first-child");
  await pins.first().press("ArrowRight");
  for (const j of [1, 2]) {
    await press(pins.nth(j));
    await press(pins.first());
  }
  await expect(page.locator(".stringRow")).toHaveCount(2);
  await scan(page, "board");
  await shot(page, info, "board");
  await press(button(page, "Save & close"));
  await page.locator(".theory").waitFor({ state: "hidden" });
  await accuse(page, 1);
  await press(button(page, "Dismiss"));
  await expect(page.getByText(/Board review .*50/)).toBeVisible();
  await scan(page, "verdict");
  await shot(page, info, "verdict");
  await press(button(page, "Play Reenactment"));
  await press(button(page, "Pause"));
  await press(button(page, "Jump to key moment"));
  await page
    .locator(".player")
    .evaluate((el) => el.scrollIntoView({ block: "center" }));
  await scan(page, "replayer");
  await shot(page, info, "replayer");
  await press(button(page, "Create an account"));
  await page.fill("[name=name]", "Morgan Bell");
  await page.fill("[name=email]", randomUUID() + "@example.org");
  await page.fill("[name=password]", "Demo-pass-891");
  await press(button(page, "Create account"));
  await page.locator(".guestStrip").waitFor({ state: "hidden" });
  await page.goto(site + "profile");
  await page.locator(".id-card").waitFor();
  await expect(page.locator(".id-card")).toContainText("50 XP");
  await scan(page, "profile");
  await shot(page, info, "profile");
});
test("register and close a full file", async ({ page, site }) => {
  await register(page, site);
  await page.goto(site + "cases/case-001/investigate");
  await expect(button(page, "Accuse")).toBeDisabled();
  await expect(page.getByText("Evidence 0/2")).toBeVisible();
  await solve(page, false);
  await expect(button(page, "Accuse")).toBeEnabled();
  await accuse(page, 2);
  await button(page, "Dismiss").click();
  await page.goto(site + "profile");
  await expect(page.locator(".id-card")).toContainText("150 XP");
});
test("daily and leaderboard", async ({ page, site }) => {
  await register(page, site);
  await page.goto(site + "daily");
  await page.getByRole("link", { name: "Open Case" }).click();
  await page.locator(".pin").first().waitFor();
  const i = Number(page.url().match(/case-(\d+)/)[1]);
  const file = seed(i);
  await expect(button(page, "Accuse")).toBeDisabled();
  await collectEvidence(page, site, file, false, "daily");
  await page.reload();
  await accuse(
    page,
    file.suspects.findIndex((s) => s.id === file.solution.culprit),
  );
  if (i === 5 || i >= 8) await button(page, "Continue").click();
  await button(page, "Dismiss").click();
  await page.getByText("Today’s board →").click();
  await page.locator(".podium").waitFor();
  await scan(page, "leaderboard");
});
test("settings and account lifecycle", async ({ page, site, browser }) => {
  await register(page, site);
  const email = await page.evaluate(
    async () => (await (await fetch("/api/auth/me")).json()).data.email,
  );
  await page.goto(site + "settings");
  await scan(page, "settings");
  await button(page, "Turn sound on").click();
  await Promise.all([
    page.waitForResponse(
      (r) =>
        r.url().endsWith("/me/settings") &&
        r.request().postDataJSON().settings.fx === "reduced" &&
        r.ok(),
    ),
    page.getByLabel("Animations").selectOption("reduced"),
  ]);
  await page.reload();
  await expect(page.getByLabel("Animations")).toHaveValue("reduced");
  await expect(button(page, "Mute sound")).toBeVisible();
  const second = await browser.newContext({
    storageState: await page.context().storageState(),
  });
  await button(page, "Log out everywhere").click();
  await page.waitForURL("**/login");
  expect((await second.request.get(site + "api/auth/me")).status()).toBe(401);
  await second.close();
  async function login(password) {
    await page.fill("[name=email]", email);
    await page.fill("[name=password]", password);
    await button(page, "Log in").click();
    await page.waitForURL(/\/(settings|cases)$/);
    if (page.url().endsWith("/cases")) {
      await page.locator("summary").first().click();
      await page.getByRole("link", { name: "Settings" }).click();
    }
    await page.locator(".settings").waitFor();
  }
  await login("Demo-pass-891");
  await page.fill("[name=currentPassword]", "Demo-pass-891");
  await page.fill("[name=newPassword]", "Demo-pass-892");
  await button(page, "Change password").click();
  await page.waitForURL("**/login");
  await login("Demo-pass-892");
  await page.getByText("Delete account", { exact: true }).click();
  await page.fill("[name=password]", "Demo-pass-892");
  await page.getByLabel("Type DELETE").fill("DELETE");
  await button(page, "Permanently delete account").click();
  await page.waitForURL("**/login");
});

function seed(n) {
  return JSON.parse(
    readFileSync(
      "../server/seed/cases/case-" + String(n).padStart(3, "0") + ".json",
    ),
  );
}
async function collectEvidence(page, site, file, all, mode = "story") {
  const csrf = (await page.context().cookies()).find((c) => c.name === "csrf");
  async function post(path, data = {}) {
    const res = await page.request.post(
      site + "api/cases/" + file.caseId + "/" + path + "?mode=" + mode,
      { data, headers: { "X-CSRF-Token": csrf.value } },
    );
    if (!res.ok())
      throw Error(file.caseId + " " + path + " " + (await res.text()));
    return (await res.json()).data;
  }
  if (mode === "story") await post("start", { mode });
  for (const clue of all ? file.clues : [file.clues[0], file.clues[2]]) {
    const base = "clues/" + clue.id + "/";
    await post(base + "inspect");
    const response = await post(base + "answer", clue.answer);
    expect(response.correct).toBe(true);
  }
  return post;
}
async function closeFile(page, site, file, all = false) {
  const post = await collectEvidence(page, site, file, all);
  await post("accuse", { suspectId: file.solution.culprit });
}
async function unlock(page, site, n) {
  await register(page, site);
  for (const i of [1, 2, 3, 4, 5, ...(n > 8 ? [8] : [])])
    await closeFile(page, site, seed(i));
}
for (const n of [8, 9, 10]) {
  const file = seed(n);
  test("casebook walkthrough " + file.topic, async ({ page, site }, info) => {
    await unlock(page, site, n);
    await closeFile(page, site, file, true);
    await page.goto(site + "cases/" + file.caseId + "/replay");
    await press(button(page, "Play Reenactment"));
    await press(button(page, "Pause"));
    if (await button(page, "Structure").isVisible())
      await press(button(page, "Structure"));
    const player = page.locator(".player");
    await player.focus();
    await player.press("Home");
    await page.locator(".diagram").waitFor();
    for (const step of file.replay.steps) {
      if (step.step > 1) await page.keyboard.press("ArrowRight");
      await expect(page.getByLabel("Replay position")).toHaveValue(
        String(step.step),
      );
    }
    await expect(page.locator(".stdout pre")).toHaveText(
      file.replay.finalState,
    );
    if (n === 8) await expect(page.locator(".diagram .badge")).toHaveCount(7);
    if (n === 9)
      await expect(page.locator(".road-map polyline")).toHaveAttribute(
        "points",
        "50,10 75,30 75,57 85,86",
      );
    if (n === 10)
      await expect(page.locator(".haul [data-path=true]")).toHaveCount(5);
    await scan(page, file.topic);
    if (info.project.name === "mobile") {
      for (const width of [360, 768, 1280, 390]) {
        await page.setViewportSize({ width, height: 844 });
        await expect
          .poll(() =>
            page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          )
          .toBe(true);
      }
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await player.evaluate((el) => el.scrollIntoView({ block: "center" }));
    if (info.project.name === "desktop") {
      mkdirSync("../docs/screenshots", { recursive: true });
      if (n === 8)
        expect(
          await page
            .locator(".diagram-scroll")
            .evaluate((el) => el.scrollWidth <= el.clientWidth),
        ).toBe(true);
      await player.screenshot({
        style: "header:has(nav) { visibility: hidden !important; }",
        path: "../docs/screenshots/" + file.topic.toLowerCase() + ".png",
      });
    }
  });
}
test("casebook Graph full investigation", async ({ page, site }) => {
  await unlock(page, site, 9);
  await page.goto(site + "cases/case-009/investigate");
  for (const [i, k] of seed(9).clues.entries()) {
    await press(page.locator(".pin").nth(i));
    await press(button(page, "Inspect"));
    await page.locator(".sheet.verified").waitFor({ state: "hidden" });
    await page.locator("dialog").waitFor({ state: "hidden" });
    if (i === 2) await press(button(page, "Line " + k.answer.line));
    if (i <= 2)
      await press(
        page
          .locator(".choices button")
          .nth(k.answer.optionIndex ?? k.answer.fixIndex),
      );
    if (i === 3)
      for (const [j, truth] of Object.values(k.answer.verdicts).entries())
        await press(
          page
            .locator(".testimony")
            .nth(j)
            .locator("button")
            .nth(truth ? 0 : 1),
        );
    if (i === 4) await press(page.locator(".sheet .portraits button").nth(3));
    await press(button(page, "Submit Finding"));
    await page.locator(".sheet.verified:visible").waitFor();
    if (page.viewportSize().width < 950) await press(button(page, "Evidence"));
  }
  await accuse(page, 3);
  await button(page, "Dismiss").click();
  await expect(button(page, "Play Reenactment")).toBeVisible();
});

test("a failed registered Daily can retry for ranked credit", async ({
  page,
  site,
}) => {
  await register(page, site);
  await page.goto(site + "daily");
  await page.getByRole("link", { name: "Open Case" }).click();
  await page.locator(".pin").first().waitFor();
  const file = seed(Number(page.url().match(/case-(\d+)/)[1]));
  const post = await collectEvidence(page, site, file, false, "daily");
  for (const suspect of file.suspects.filter(
    (s) => s.id !== file.solution.culprit,
  ))
    await post("accuse", { suspectId: suspect.id });
  await page.goto(site + "cases/" + file.caseId + "/verdict?mode=daily");
  await expect(
    page.getByRole("link", { name: "Retry", exact: true }),
  ).toBeVisible();
  await page.goto(site + "daily");
  await expect(page.locator(".dispatch")).not.toContainText("Practice");
  await page.getByRole("link", { name: "Retry", exact: true }).click();
  await page.locator(".pin").first().waitFor();
  await collectEvidence(page, site, file, false, "daily");
  const result = await post("accuse", { suspectId: file.solution.culprit });
  expect(result).toMatchObject({ countsForLeaderboard: true, dailyBonus: 50 });
  await page.goto(site + "cases/" + file.caseId + "/verdict?mode=daily");
  await expect(
    page.getByRole("link", { name: "Practice", exact: true }),
  ).toBeVisible();
});

test("guest Daily has no bonus promise or empty rank", async ({
  page,
  site,
}) => {
  await page.goto(site + "login");
  await press(button(page, "Try as Guest"));
  await expect(page.locator(".dispatch")).toContainText("Unranked");
  await expect(page.locator(".dispatch")).not.toContainText("+50");
  await page.goto(site + "daily");
  await expect(page.getByText(/50 bonus XP/)).toHaveCount(0);
  await page.getByRole("link", { name: "Open Case" }).click();
  await page.locator(".pin").first().waitFor();
  const file = seed(Number(page.url().match(/case-(\d+)/)[1]));
  const post = await collectEvidence(page, site, file, false, "daily");
  const result = await post("accuse", { suspectId: file.solution.culprit });
  expect(result).toMatchObject({ countsForLeaderboard: false, dailyBonus: 0 });
  await page.goto(site + "cases/" + file.caseId + "/verdict?mode=daily");
  await expect(page.locator(".dispatch")).toContainText("Unranked");
  await expect(page.locator(".receipt")).not.toContainText("Daily bonus");
  await page.goto(site + "daily");
  await expect(page.locator(".dispatch")).toContainText("Rewatch");
  await expect(page.locator(".dispatch")).toContainText("Unranked");
  await expect(page.locator(".dispatch")).not.toContainText("#");
  await expect(page.locator(".dispatch")).not.toContainText("+50");
});
