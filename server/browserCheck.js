import { MongoMemoryServer } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const db = await MongoMemoryServer.create();
let server, web;
try {
  Object.assign(process.env, {
    JWT_SECRET: randomUUID(),
    CLIENT_URL: "http://127.0.0.1:4173",
    MONGO_URI: db.getUri("check"),
  });
  await import("./seed/seed.js");
  await mongoose.connect(process.env.MONGO_URI);
  server = (await import("./app.js")).default.listen(0, "127.0.0.1");
  await once(server, "listening");
  process.env.PORT = String(server.address().port);
  process.chdir("../client");
  const require = createRequire(resolve("package.json"));
  const { preview } = await import(pathToFileURL(require.resolve("vite")));
  web = await preview({ preview: { host: "127.0.0.1", port: 4173 } });
  process.env.TEST_URL = web.resolvedUrls.local[0];
  if (process.argv[2]) await import("../client/communitySmoke.js");
  else await import("../client/smoke.js");
} finally {
  await web?.close();
  server?.close();
  await mongoose.disconnect();
  await db.stop();
}
