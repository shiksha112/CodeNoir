import { test, expect, beforeAll, afterAll } from "@jest/globals";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { agentFor } from "./testAgent.js";
import { readFileSync } from "node:fs";
import mongoose from "mongoose";
import Case from "./models/Case.js";
import Attempt from "./models/Attempt.js";
import User from "./models/User.js";
const c = JSON.parse(readFileSync("seed/cases/case-001.json"));
let db;
beforeAll(async () => {
  db = await MongoMemoryServer.create();
  Object.assign(process.env, {
    MONGO_URI: db.getUri(),
    JWT_SECRET: crypto.randomUUID(),
    CLIENT_URL: "http://localhost:5173",
  });
  await mongoose.connect(db.getUri());
  await Case.create(c);
});
afterAll(async () => {
  await mongoose.disconnect();
  await db?.stop();
});
test("server rejects forged, empty, partial and non-decisive evidence without writing", async () => {
  const base = "/api/cases/case-001/";
  const other = await agentFor((await import("./app.js")).default);
  const id = (await other.post("/api/auth/guest").send({}).expect(201)).body
    .data.id;
  const start = (
    await other
      .post(base + "start")
      .send({})
      .expect(200)
  ).body.data;
  const read = async () => ({
    attempt: await Attempt.findById(start.attemptId).lean(),
    user: await User.findById(id).lean(),
    events: await mongoose.connection
      .collection("xpevents")
      .find({ userId: new mongoose.Types.ObjectId(id) })
      .toArray(),
  });
  const before = await read();
  await other
    .post(base + "accuse")
    .send({
      suspectId: "June",
      evidence: { eligible: true },
      solvedClues: ["c1", "c3"],
    })
    .expect(400);
  expect(await read()).toEqual(before);
  for (let n = 0; n <= 2; n++) {
    const current = (await other.get(base + "attempt").expect(200)).body.data;
    expect(current.evidence).toEqual({
      solved: n,
      required: 2,
      needsDecisive: true,
      eligible: false,
    });
    expect(JSON.stringify(current)).not.toContain("isDecisive");
    const snapshot = await read();
    for (const suspectId of ["Ava", "June"]) {
      const res = await other
        .post(base + "accuse")
        .send({ suspectId })
        .expect(409);
      expect(res.body.message).toMatch(/decisive/);
    }
    expect(await read()).toEqual(snapshot);
    const k = c.clues[n],
      path = base + "clues/" + k.id;
    await other
      .post(path + "/inspect")
      .send({})
      .expect(200);
    await other
      .post(path + "/answer")
      .send(k.answer)
      .expect(200);
  }
  const resumed = (
    await other
      .post(base + "start")
      .send({})
      .expect(200)
  ).body.data;
  expect(resumed.attemptId).toBe(start.attemptId);
  expect(resumed.evidence.eligible).toBe(true);
  await other
    .post(base + "accuse")
    .send({ suspectId: "June" })
    .expect(200);
});
