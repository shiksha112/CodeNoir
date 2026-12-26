import { fork } from "node:child_process";
import { once } from "node:events";
import lighthouse from "lighthouse";
import { chromium } from "playwright";
const child = fork("../server/preview.js", [], {
  stdio: ["ignore", "ignore", "inherit", "ipc"],
});
let context;
try {
  const [url] = await once(child, "message");
  const port = 9337;
  context = await chromium.launchPersistentContext("", {
    channel: "chrome",
    args: ["--remote-debugging-port=" + port],
  });
  const page = context.pages()[0];
  await page.goto(url);
  await page.getByRole("button", { name: "Try as Guest" }).click();
  await page.locator(".dispatch").waitFor();
  if (!process.argv.includes("--replay-only")) {
    const { lhr } = await lighthouse(url + "cases/case-001/investigate", {
      port,
      disableStorageReset: true,
      logLevel: "error",
    });
    console.info(
      lhr.finalDisplayedUrl,
      Object.fromEntries(
        Object.entries(lhr.categories).map(([k, v]) => [k, v.score]),
      ),
    );
    for (const { id } of lhr.categories.accessibility.auditRefs)
      if (lhr.audits[id].score === 0) console.info(id);
  }
  const p = await context.newPage();
  await p.goto(url + "cases/case-001/investigate");
  await p.getByRole("button", { name: "Accuse", exact: true }).click();
  await p.locator("dialog .portraits button").nth(2).click();
  for (const name of [
    "File warrant",
    "Confirm accusation",
    "Dismiss",
    "Play Reenactment",
    "Pause",
  ])
    await p.getByRole("button", { name, exact: true }).click();
  await p
    .locator(".player")
    .evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
  await p.waitForTimeout(1700);
  const session = await context.newCDPSession(p);
  await session.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  for (const moving of [false, true])
    console.info(
      moving ? "4x CPU frames per second" : "Idle frames per second",
      await p.evaluate(
        (moving) =>
          new Promise((resolve) => {
            const start = performance.now();
            let count = 0;
            const timer =
              moving &&
              setInterval(
                () =>
                  document.querySelector('[aria-label="Next step"]').click(),
                250,
              );
            function frame(t) {
              count++;
              if (t - start < 2500) requestAnimationFrame(frame);
              else {
                clearInterval(timer);
                resolve(Math.round((1000 * count) / (t - start)));
              }
            }
            requestAnimationFrame(frame);
          }),
        moving,
      ),
    );
} finally {
  await context?.close();
  if (child.connected) child.send("stop");
}
