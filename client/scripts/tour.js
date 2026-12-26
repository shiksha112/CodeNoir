import { fork } from "node:child_process";
import { once } from "node:events";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const child = fork("../server/preview.js", [], {
  stdio: ["ignore", "ignore", "inherit", "ipc"],
});
let browser;
try {
  const [url] = await once(child, "message");
  browser = await chromium.launch({ channel: "chrome" });
  const p = await browser.newPage({
    viewport: { width: 360, height: 740 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(12000);
  await p.goto(url);
  await p.getByRole("button", { name: "Try as Guest" }).click();
  await p.locator('article a[href="/cases/case-000"]').click();
  await p.getByText("Begin Investigation").click();
  const coach = p.locator(".coach");
  await coach.waitFor();
  for (let i = 0; i < 7; i++) {
    await p.waitForTimeout(250);
    const r = await coach.boundingBox(),
      spot = await p.locator(".cutout").boundingBox();
    console.info(
      i + 1,
      Math.round(r.y),
      Math.round(spot.y),
      Math.round(spot.height),
    );
    assert(
      r.x >= 0 && r.x + r.width <= 360 && r.y >= 0 && r.y + r.height <= 740,
    );
    assert(
      spot.width > 0 &&
        spot.height > 0 &&
        spot.y < 740 &&
        spot.y + spot.height > 0,
    );
    await coach
      .getByRole("button", { name: i === 6 ? "Finish" : "Next" })
      .click();
  }
  await coach.waitFor({ state: "hidden" });
} finally {
  await browser?.close();
  if (child.connected) child.send("stop");
}
