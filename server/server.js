import { schedule, revalidate } from "./services/dailyService.js";
import app from "./app.js";
import connect from "./config/db.js";
import env from "./config/env.js";
import { cleanupGuests } from "./services/guestCleanupService.js";
import { log, capture } from "./services/log.js";
let db,
  server,
  closing = false;
async function stop(code = 0, err) {
  if (closing) return;
  closing = true;
  if (err) {
    log.fatal({ type: err.name }, "Fatal error");
    capture(err);
  }
  setTimeout(() => process.exit(1), 10000).unref();
  if (server) await new Promise((resolve) => server.close(resolve));
  await db?.disconnect();
  process.exit(code);
}
process.on("SIGTERM", () => stop());
process.on("SIGINT", () => stop());
process.on("uncaughtException", (e) => stop(1, e));
process.on("unhandledRejection", (e) => stop(1, e));
db = await connect();
await cleanupGuests();
async function prepareDaily() {
  try {
    // Startup picks up deployed rules. The hourly pass catches external
    // publication edits even on standalone MongoDB without change streams.
    const apply = process.argv.includes("--apply");
    const rows = await revalidate({ apply });
    if (rows.length) log.info({ apply, rows }, "Daily revalidation");
    await schedule({ persist: true });
  } catch (error) {
    log.error(
      { type: error.name },
      "Daily scheduling failed. Check the published case pool and database.",
    );
  }
}
await prepareDaily();
setInterval(prepareDaily, 3600000).unref();
setInterval(
  () =>
    cleanupGuests().catch((e) =>
      log.error({ type: e.name }, "Guest cleanup failed"),
    ),
  3600000,
).unref();
server = app.listen(env.PORT, () =>
  log.info({ port: env.PORT }, "CodeNoir API"),
);
