import { MongoMemoryServer } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { preview } from "../client/node_modules/vite/dist/node/index.js";
import { fileURLToPath } from "node:url";
const db = await MongoMemoryServer.create();
Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: randomUUID(),
  MONGO_URI: db.getUri(),
  CLIENT_URL: "http://127.0.0.1:4173",
});
await import("./seed/seed.js");
await mongoose.connect(process.env.MONGO_URI);
const server = (await import("./app.js")).default.listen(0, "127.0.0.1");
await once(server, "listening");
process.env.PORT = String(server.address().port);
process.chdir(fileURLToPath(new URL("../client/", import.meta.url)));
const web = await preview({
  preview: { host: "127.0.0.1", port: process.send ? 0 : 4173 },
});
const url = web.resolvedUrls.local[0];
console.info("Preview ready", url);
process.send?.(url);
async function stop() {
  await web.close();
  server.close();
  await mongoose.disconnect();
  await db.stop();
  process.exit();
}
process.once("message", stop);
process.once("SIGTERM", stop);
process.once("disconnect", stop);
