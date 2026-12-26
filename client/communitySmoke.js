import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const errors = [];
const page = await browser.newPage({ reducedMotion: "reduce" });
page.setDefaultTimeout(10000);
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (["error", "warning"].includes(m.type())) errors.push(m.text());
});
const click = (name) => page.getByRole("button", { name, exact: true }).click();
const sizes = async (label) => {
  for (const width of [1280, 768, 360]) {
    await page.setViewportSize({ width, height: 830 });
    await page.evaluate(() => document.fonts.ready);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
      label + " " + width,
    );
    if (width !== 768)
      await page.screenshot({ path: "dist/" + label + width + ".png" });
  }
  console.info(label, "OK");
};
async function solve(i, rankup) {
  const file = JSON.parse(
    readFileSync(
      new URL(
        "../server/seed/cases/case-" + String(i + 1).padStart(3, "0") + ".json",
        import.meta.url,
      ),
    ),
  );
  if (
    await page.getByRole("button", { name: "Accuse", exact: true }).isDisabled()
  ) {
    const mode = new URL(page.url()).searchParams.get("mode") || "story";
    const csrf = (await page.context().cookies()).find(
      (c) => c.name === "csrf",
    );
    for (const k of [file.clues[0], file.clues[2]]) {
      for (const [action, data] of [
        ["inspect", {}],
        ["answer", k.answer],
      ]) {
        const url = new URL(
          "/api/cases/" +
            file.caseId +
            "/clues/" +
            k.id +
            "/" +
            action +
            "?mode=" +
            mode,
          page.url(),
        );
        const res = await page.request.post(url.href, {
          data,
          headers: { "X-CSRF-Token": csrf.value },
        });
        assert(res.ok());
      }
    }
    await page.reload();
  }
  await click("Accuse");
  await page
    .locator("dialog .portraits button")
    .nth(file.suspects.findIndex((s) => s.id === file.solution.culprit))
    .click();
  await click("File warrant");
  await click("Confirm accusation");
  await page.locator(".receipt").waitFor();
  if (rankup) await click("Continue");
  if (await page.getByText("Dismiss", { exact: true }).isVisible())
    await click("Dismiss");
  await page.locator("h1 .stamp").waitFor();
}
try {
  await page.goto(process.env.TEST_URL + "register");
  await page.fill("[name=name]", "Robin");
  await page.fill("[name=email]", crypto.randomUUID() + "@example.org");
  await page.fill("[name=password]", crypto.randomUUID());
  await page.click("form button");
  await page.locator(".dispatch").waitFor();
  await sizes("hub");
  if (process.argv[2] === "deep") {
    for (const i of [5, 6]) {
      await page
        .locator('article a.panel[href$="case-00' + (i + 1) + '"]')
        .click();
      await page.getByText("Begin Investigation").click();
      await page.locator(".pin").first().click();
      await click("Inspect");
      await page.locator(".rebuild").waitFor();
      const names =
        i === 5
          ? ["Fay", "Otis", "Vera", "Joss"]
          : ["Bess", "Lin", "Arlo", "Zed"];
      const rows = page.locator(".rebuild b");
      await sizes("rebuild");
      for (const [j, n] of names.entries()) {
        for (let k = (await rows.allTextContents()).indexOf(n); k > j; k--)
          await click("Move " + n + " up");
      }
      await click("Submit Finding");
      await page.locator(".sheet.verified:visible").waitFor();
      await click("Evidence");
      await page.locator(".pin").nth(2).click();
      await click("Inspect");
      for (let j = 0; j < 3; j++)
        await page
          .locator(".testimony")
          .nth(j)
          .locator("button")
          .nth(i === 5 ? j % 2 : 1 - (j % 2))
          .click();
      await click("Submit Finding");
      await page.locator(".sheet.verified:visible").waitFor();
      await click("Evidence board");
      await click("+ " + names[2] + " Vale");
      await click(i === 5 ? "+ Carbon strip" : "+ Service roll");
      await click("+ Under the desk lamp");
      for (const j of [1, 2]) {
        await page.locator(".slip strong").nth(j).click();
        await page.locator(".slip strong").first().click();
      }
      await page.locator(".stringRow").nth(1).waitFor();
      await sizes("board");
      await click("Save & close");
      await page.locator(".theory").waitFor({ state: "hidden" });
      await solve(i, i === 6);
      await page.getByText(/Board review .*50/).waitFor();
      await click("Review evidence board");
      await page.locator(".stringRow").nth(1).waitFor();
      await click("Close");
      await page.getByText("Back to Hub").click();
    }
  } else if (process.argv[2] === "pack") {
    for (let i = 0; i < 5; i++) {
      await page
        .locator('article a.panel[href$="case-00' + (i + 1) + '"]')
        .click();
      await page.getByText("Begin Investigation").click();
      await page.locator(".pin").nth(3).waitFor();
      if (i >= 2) {
        for (let j = 0; j < 4; j++) {
          await page.locator(".pin").nth(j).click();
          await click("Inspect");
          if (j === 2) await click("Line " + [5, 6, 8][i - 2]);
          if (j === 3)
            await page.locator(".sheet .portraits button").nth(3).click();
          else
            await page
              .locator(".choices button")
              .nth(
                [
                  [2, 3, 1],
                  [3, 1, 1],
                  [0, 0, 1],
                ][i - 2][j],
              )
              .click();
          await click("Submit Finding");
          await page.locator(".sheet.verified:visible").waitFor();
          await click("Evidence");
        }
      }
      await solve(i, i === 1 || i === 4);
      if (i >= 2) {
        await click("Jump to step 6");
        await click("Structure");
        await page.locator(i === 4 ? ".buckets" : ".cells").waitFor();
        await sizes("case" + i);
      }
      await page.getByText("Back to Hub").click();
    }
  } else {
    await page.locator(".dispatch a").first().click();
    await page.locator(".dispatch .story").waitFor();
    await sizes("daily");
    await page.getByRole("link", { name: "Open Case" }).click();
    await page.locator(".pin").nth(3).waitFor();
    const i = Number(page.url().match(/case-(\d+)/)[1]) - 1;
    await solve(i, i === 4 || i >= 7);
    await page.getByText(/Counted ·/).waitFor();
    await page.getByText("Today’s board →").click();
    await page.locator(".podium").waitFor();
    await sizes("leaderboard");
    await click("This Week");
    await page.locator(".podium").waitFor();
    await click("All-Time");
    await page.locator(".podium").waitFor();
    await page.locator(".rank-link").click();
    await click("Edit profile");
    await click("Portrait 3");
    await page.getByLabel("Detective name").fill("Robin Vale");
    await click("Save profile");
    await page.getByRole("heading", { name: "Robin Vale" }).waitFor();
    await sizes("profile");
  }
  assert.deepEqual(errors, []);
} catch (e) {
  console.info(
    page.url(),
    errors,
    (await page.locator("body").innerText()).slice(0, 450),
  );
  throw e;
} finally {
  await browser.close();
}
