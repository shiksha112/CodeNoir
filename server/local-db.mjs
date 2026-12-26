import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { MongoMemoryServer } from "mongodb-memory-server-core";

const dbPath = resolve("../.local-mongo");
await mkdir(dbPath, { recursive: true });
const db = await MongoMemoryServer.create({
  instance: {
    ip: "127.0.0.1",
    port: 27017,
    dbPath,
    storageEngine: "wiredTiger",
  },
  portGeneration: false,
});
console.info("Local CodeNoir MongoDB ready at", db.getUri("codenoir"));
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, async () => {
    await db.stop({ doCleanup: false });
    process.exit(0);
  });
}
