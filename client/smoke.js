import { chromium } from "playwright";
import assert from "node:assert/strict";
const errors = [];
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(9000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type())) errors.push(m.text());
  });
  async function sizes() {
    await page.evaluate(() => document.fonts.ready);
    for (const width of [1280, 768, 360]) {
      await page.setViewportSize({ width, height: 830 });
      const w = await page.evaluate(() => document.documentElement.scrollWidth);
      console.info(page.url(), width, w);
      assert.equal(w, width);
      if (process.env.SNAP && page.url().endsWith("/"))
        await page.screenshot({ path: "dist/" + width + ".png" });
    }
  }
  await page.goto(process.env.TEST_URL || "http://localhost:5173");
  await page.locator(".hero").waitFor();
  await sizes();
  await page.getByRole("link", { name: "Open a Case" }).click();
  await page.locator("form").waitFor();
  await sizes();
  await page.fill("[name=name]", "Demo");
  await page.fill("[name=email]", crypto.randomUUID() + "@example.org");
  await page.fill("[name=password]", crypto.randomUUID());
  await page.click("form button");
  await page.locator("article a.panel").nth(1).waitFor();
  await page.reload();
  await page.locator("article a.panel").nth(1).waitFor();
  await sizes();
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  for (const index of [0, 1]) {
    await page
      .locator('article a.panel[href$="case-00' + (index + 1) + '"]')
      .click();
    await page.locator(".photo").nth(3).waitFor();
    await sizes();
    // Both ordinary cases have exactly enough AP for all four clues.
    if (!index) {
      await page.route(
        "**/case-001/start",
        async (route) => {
          const response = await route.fetch();
          const json = await response.json();
          json.data.apRemaining = 0;
          await route.fulfill({ response, json });
        },
        { times: 1 },
      );
    }
    await page.getByText("Begin Investigation").click();
    if (!index) {
      await page.locator(".pin").first().click();
      await page.getByText("Insufficient AP").waitFor();
      assert.equal(await page.locator("dialog").count(), 0);
      await page.reload();
    }
    await page.locator(".pin").nth(3).waitFor();
    await sizes();
    for (const i of [0, 1, 2, 3]) {
      await page.locator(".pin").nth(i).click();
      await click("Inspect");
      await page.locator(".terminal:visible").waitFor();
      if (!index && i === 0) {
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.screenshot({ path: "dist/desk.png" });
        await page.setViewportSize({ width: 360, height: 830 });
      }
      if (i === 0 && !index) {
        await click("Request hint");
        await click("Show hint");
        await page.locator(".bubble:visible").waitFor();
        await page.reload();
        await click("Notebook");
        await click("Hints");
        await page.locator(".book article:visible").waitFor();
        await click("Evidence");
        await page.locator(".pin").first().click();
        await page.locator(".terminal:visible").waitFor();
      }
      if (i === 2) await click("Line 9");
      if (i === 3)
        await page.locator(".sheet .portraits button").nth(2).click();
      else
        await page
          .locator(".choices button")
          .nth(i === 2 ? 1 : index ? i : 3)
          .click();
      await click("Submit Finding");
      await page.locator(".sheet.verified:visible").waitFor();
      await sizes();
      await click("Evidence");
    }
    await click("Accuse");
    if (!index) {
      await page.locator("dialog .portraits button").first().click();
      await click("File warrant");
      await click("Confirm accusation");
      await page
        .locator("dialog .stamp")
        .filter({ hasText: "Wrong suspect" })
        .waitFor();
    }
    await page.locator("dialog .portraits button").nth(2).click();
    await click("File warrant");
    await click("Confirm accusation");
    await page.locator(".receipt").waitFor();
    if (index) await click("Continue");
    await click("Dismiss");
    await sizes();
    await page.reload();
    await page.locator(".receipt").waitFor();
    if (index) await click("Continue");
    await click("Play Reenactment");
    await click("Pause");
    await click("Jump to step 5");
    await sizes();
    await click("Structure");
    await sizes();
    await click("Crime scene");
    await sizes();
    assert.equal(await page.locator(".actors img").count(), 4);
    await click("Crime scene");
    await click("Jump to key moment");
    await page.locator(".critical").waitFor();
    await page.locator(".player").focus();
    await page.keyboard.press("End");
    await click("Console");
    assert.equal(
      await page.locator(".stdout pre").textContent(),
      index ? "Eva\nIra\nLou\nKit" : "Noel\nJune\nMilo\nAva",
    );
    await page.getByText("Back to Hub").click();
    await page.getByText("Rewatch Reenactment").nth(index).click();
    await page.waitForURL("**/replay");
    await click("Jump to step 5");
    await page.setViewportSize({ width: 1280, height: 900 });
    await page
      .locator(".player")
      .screenshot({ path: "dist/replay" + index + ".png" });
    await click("Crime scene");
    await page
      .locator(".player")
      .screenshot({ path: "dist/scene" + index + ".png" });
    await click("Crime scene");
    await page.locator(".player").focus();
    await page.keyboard.press("Home");
    await page.keyboard.press("]");
    await page.keyboard.press("Space");
    await page.getByText(/Step 2 \/ 14/).waitFor();
    await page.keyboard.press("Space");
    await page.getByRole("button", { name: "Play", exact: true }).waitFor();
    await page.keyboard.press("k");
    await page.locator(".critical").waitFor();
    await click("Jump to step 5");
    await page.setViewportSize({ width: 360, height: 830 });
    await page
      .locator(".player")
      .screenshot({ path: "dist/mobile" + index + ".png" });
    await page.getByText("← Case Board").click();
    await page.locator("article a.panel").nth(1).waitFor();
  }
  await page.locator("nav").getByText("Detective", { exact: true }).waitFor();
  await page.click("nav summary");
  await page.getByText("Log out").click();
  await page.locator(".hero").waitFor();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
