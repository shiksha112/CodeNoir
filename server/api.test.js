import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { agentFor } from "./testAgent.js";
import mongoose from "mongoose";
import Case from "./models/Case.js";
import { summary, briefing } from "./services/caseSanitizer.js";
import first from "./seed/cases/case-001.json" with { type: "json" };
import second from "./seed/cases/case-002.json" with { type: "json" };
function safe(data) {
  assert.doesNotMatch(
    JSON.stringify(data),
    /"(answer|solution|trace|replay|expectedOutput|replacement|isRedHerring|hint|code|options|passwordHash)":/,
  );
}
test("public projection", () => {
  for (const c of [first, second]) {
    safe(summary(c, "Rookie"));
    const file = briefing(c, "Rookie");
    safe(file);
    assert.equal(file.suspects[2].statement, undefined);
  }
});
test("session and case access", async (t) => {
  const db = await MongoMemoryServer.create();
  t.after(async () => {
    await mongoose.disconnect();
    await db.stop();
  });
  Object.assign(process.env, {
    MONGO_URI: db.getUri("test"),
    JWT_SECRET: randomBytes(32).toString("hex"),
    CLIENT_URL: "http://localhost:5173",
  });
  await import("./seed/seed.js");
  await mongoose.connect(process.env.MONGO_URI);
  const { default: app } = await import("./app.js");
  const agent = await agentFor(app);
  const data = { name: "Sam", email: "sam@example.org", password: "raincoat" };
  await agent.get("/api/cases").expect(401);
  await agent.post("/api/auth/register").send({}).expect(400);
  safe((await agent.post("/api/auth/register").send(data).expect(201)).body);
  await agent.post("/api/auth/register").send(data).expect(409);
  await agent.get("/api/auth/me").expect(200);
  const rows = (await agent.get("/api/cases").expect(200)).body.data;
  assert.equal(rows.length, 11);
  safe(rows);
  for (const row of rows) {
    if (["case-005", "case-008", "case-009", "case-010"].includes(row.caseId)) {
      assert.equal(row.locked, true);
      await agent.get("/api/cases/" + row.caseId).expect(403);
      continue;
    }
    const file = (await agent.get("/api/cases/" + row.caseId).expect(200)).body
      .data;
    safe(file);
    assert.equal(file.suspects.length, file.isTutorial ? 3 : 4);
    assert.equal(file.actionPoints, file.isTutorial ? 6 : 5);
  }
  await Case.updateOne({ caseId: first.caseId }, { unlockRank: "Chief" });
  await agent.get("/api/cases/" + first.caseId).expect(403);
  await agent.post("/api/auth/logout").expect(200);
  await agent.get("/api/auth/me").expect(401);
  const { email, password } = data;
  await agent
    .post("/api/auth/login")
    .send({ email, password: "incorrect" })
    .expect(401);
  await agent.post("/api/auth/login").send({ email, password }).expect(200);
});
