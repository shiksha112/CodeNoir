import { test, expect, beforeAll, afterAll } from "@jest/globals";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { agentFor } from "./testAgent.js";
import { readFileSync } from "node:fs";
import mongoose from "mongoose";
import Case from "./models/Case.js";
import Attempt from "./models/Attempt.js";
import User from "./models/User.js";
const c = JSON.parse(readFileSync("seed/cases/case-001.json"));
let db, agent;
beforeAll(async () => {
  db = await MongoMemoryServer.create();
  Object.assign(process.env, {
    MONGO_URI: db.getUri(),
    JWT_SECRET: crypto.randomUUID(),
    CLIENT_URL: "http://localhost:5173",
  });
  await mongoose.connect(db.getUri());
  await Case.create(c);
  agent = await agentFor((await import("./app.js")).default);
  await agent
    .post("/api/auth/register")
    .send({ email: "test@example.org", name: "Test", password: "password1" })
    .expect(201);
});
afterAll(async () => {
  await mongoose.disconnect();
  await db?.stop();
});
async function call(path, body, status = 200) {
  const url = "/api/cases/case-001" + path;
  const r = await (body ? agent.post(url).send(body) : agent.get(url)).expect(
    status,
  );
  const data = r.body.data;
  if (path === "/replay" && status === 200) {
    expect(Object.keys(data.replay).sort()).toEqual([
      "code",
      "language",
      "steps",
    ]);
    return data;
  }
  expect(JSON.stringify(r.body)).not.toMatch(
    /"(expectedOutput|expectedOutputAfterFix|replacement)":/,
  );
  if (!data?.outcome) {
    const payload = JSON.stringify(r.body);
    if (!path.endsWith("/hint")) expect(payload).not.toMatch(/"hint":/);
    if (!path.endsWith("/inspect"))
      expect(payload).not.toMatch(/"(code|options|question|statements)":/);
    if (!path.endsWith("/answer") || !data?.correct)
      expect(payload).not.toMatch(/"reveal":/);
    for (const clue of c.clues) {
      if (
        !data?.findings?.some((f) => f.id === clue.id) &&
        !(path.endsWith(clue.id + "/answer") && data?.correct)
      )
        expect(payload).not.toContain(clue.reveal);
      if (!path.endsWith(clue.id + "/hint"))
        expect(payload).not.toContain(clue.hint);
    }
  }
  if (!data?.outcome) {
    const s = JSON.stringify(r.body);
    expect(s).not.toMatch(
      /"(answer|solution|trace|replay|isRedHerring|optionIndex|fixIndex)":/,
    );
    expect(s).not.toContain(c.solution.reasoning);
    expect(s).not.toContain(JSON.stringify(c.replay.code));
    for (const step of c.replay.steps) expect(s).not.toContain(step.note);
    for (const k of c.clues) {
      if (!path.endsWith("/hint")) expect(s).not.toContain(k.hint);
      if (!path.endsWith("/inspect"))
        expect(s).not.toContain(JSON.stringify(k.code));
      if (!path.endsWith("/answer") && !["/attempt", "/start"].includes(path))
        expect(s).not.toContain(k.reveal);
    }
    if (!path.endsWith("c4/inspect"))
      expect(s).not.toContain(c.suspects[0].statement);
  }
  return data;
}
test("play, replay, race and fail", async () => {
  await call("/attempt", null, 404);
  await call("");
  await call("/replay", null, 403);
  const old = await call("/start", {});
  await Attempt.updateOne({ _id: old.attemptId }, { caseVersion: 2 });
  const fresh = await call("/start", {});
  expect(fresh.attemptId).not.toBe(old.attemptId);
  expect((await Attempt.findById(old.attemptId)).status).toBe("abandoned");
  expect((await Attempt.findById(fresh.attemptId)).caseVersion).toBe(3);
  await call("/replay", null, 403);

  await Attempt.updateOne(
    { _id: fresh.attemptId },
    { $unset: { caseVersion: 1 } },
  );
  const starts = await Promise.all(
    Array.from({ length: 5 }, () => call("/start", {})),
  );
  expect((await Attempt.findById(fresh.attemptId)).status).toBe("abandoned");
  expect(new Set(starts.map((a) => a.attemptId)).size).toBe(1);
  await call("/verdict", null, 409);
  await call("/clues/c4/inspect", {}, 409);
  await call("/clues/c1/hint", {}, 409);
  await call("/clues/c1/answer", { optionIndex: 0 }, 409);
  for (const k of c.clues) {
    const path = "/clues/" + k.id;
    const content = await call(path + "/inspect", {});
    expect(content.code).toBe(k.code);
    if (k.id === "c1") {
      expect((await call(path + "/answer", { optionIndex: 0 })).correct).toBe(
        false,
      );
      for (let i = 0; i < 2; i++)
        expect((await call(path + "/hint", {})).hintsUsed).toHaveLength(1);
    }
    expect((await call(path + "/answer", k.answer)).reveal).toBe(k.reveal);
    await call("/attempt");
  }
  const accuse = (suspectId) => call("/accuse", { suspectId });
  expect((await accuse("Ava")).accusationsLeft).toBe(2);
  const parallel = await Promise.all(
    Array.from({ length: 5 }, () =>
      agent.post("/api/cases/case-001/accuse").send({ suspectId: "June" }),
    ),
  );
  expect(parallel.map((r) => r.status).sort()).toEqual([
    200, 409, 409, 409, 409,
  ]);
  const v = parallel.find((r) => r.status === 200).body.data;
  expect(v).toMatchObject({
    outcome: "solved",
    xpAwarded: 150,
    breakdown: {
      cluePenalties: -100,
      accusationPenalties: -150,
      hintPenalties: -75,
    },
  });
  expect(await call("/verdict")).toEqual(v);
  expect(v.replay.steps).toEqual(c.replay.steps);
  expect((await call("/replay")).replay).toEqual(v.replay);
  await call("/accuse", { suspectId: "June" }, 409);
  await call("/start", {});
  await call("/replay");
  await call("/verdict", null, 409);
  await Attempt.updateOne({ status: "in_progress" }, { apRemaining: 1 });
  await Promise.all(
    Array.from({ length: 5 }, () => call("/clues/c1/inspect", {})),
  );
  expect((await call("/attempt")).apRemaining).toBe(0);
  await call("/clues/c2/inspect", {}, 409);
  await call("/accuse", { suspectId: "June" }, 409);
  await Attempt.updateOne(
    { status: "in_progress" },
    { apRemaining: c.actionPoints - 1 },
  );
  const { run } = await import("./services/attemptService.js");
  async function gather() {
    const { userId } = await Attempt.findOne({ status: "in_progress" });
    for (const k of [c.clues[0], c.clues[2]]) {
      await run(c, userId, "inspect", k.id, {});
      await run(c, userId, "answer", k.id, k.answer);
    }
  }
  await gather();
  const replay = await accuse("June");
  expect(replay.xpAwarded).toBe(0);
  const user = await User.findOne();
  expect(user.xp).toBe(150);
  expect(user.caseStats[0].bestScore).toBe(replay.breakdown.final);
  await call("/start", {});
  await gather();
  await accuse("Ava");
  await accuse("Milo");
  expect(await accuse("Noel")).toMatchObject({
    outcome: "failed",
    stars: 0,
    xpAwarded: 0,
    culprit: { id: "June" },
  });
});

test("reconstruction, private claims, competing boards and settlement", async () => {
  const file = JSON.parse(readFileSync("seed/cases/case-006.json"));
  await Case.create(file);
  const base = "/api/cases/case-006/",
    url = base + "board";
  async function post(path, body = {}, status = 200) {
    const r = await agent
      .post(base + path)
      .send(body)
      .expect(status);
    if (!r.body.data?.outcome)
      expect(JSON.stringify(r.body)).not.toMatch(
        /"(answer|actual|claimedValue|supports|clears|isDecisive)":/,
      );
    return r.body.data;
  }
  await post("start");
  const other = await agentFor((await import("./app.js")).default);
  await other
    .post("/api/auth/register")
    .send({ email: "other@example.org", name: "Other", password: "password1" })
    .expect(201);
  await other.get(url).expect(409);
  const get = async () => (await agent.get(url).expect(200)).body.data.board;
  expect(await get()).toEqual({ rev: 0, nodes: [], links: [] });
  const nodes = ["Vera", "c1", "c3", null].map((refId, i) => ({
    id: crypto.randomUUID(),
    x: 40,
    y: i * 100,
    ...(i === 3
      ? { kind: "note", text: "<b>Test</b>" }
      : { kind: i ? "finding" : "suspect", refId }),
  }));
  const links = nodes.slice(1, 3).map((n) => ({
    id: crypto.randomUUID(),
    from: n.id,
    to: nodes[0].id,
    kind: "suspects",
  }));
  const b = { rev: 0, nodes, links };
  await agent.put(url).send(b).expect(400);
  const k = await post("clues/c1/inspect");
  expect((await post("clues/c1/inspect")).items).toEqual(k.items);
  const order = k.items.map((i) => i.id);
  expect(order).not.toEqual(file.clues[0].answer.order);
  await post("clues/c1/answer", { order: order.map(() => order[0]) }, 400);
  await post("clues/c1/answer", { order });
  await post("clues/c1/answer", file.clues[0].answer);
  const q = await post("clues/c3/inspect");
  expect(Object.keys(q.claims[0]).sort()).toEqual(["id", "text"]);
  await post("clues/c3/answer", { verdicts: { c1: true } }, 400);
  const wrong = await post("clues/c3/answer", {
    verdicts: { c1: true, c2: true, c3: true },
  });
  expect(wrong).toEqual({
    correct: false,
    newlyUnlocked: [],
    wrongClueAnswers: 2,
  });
  await post("clues/c3/answer", file.clues[2].answer);
  await other.put(url).send(b).expect(409);
  await agent.put(url).send(b).expect(200);
  const saved = await get();
  expect(saved.nodes[3].text).toBe("Test");
  expect((await agent.put(url).send(b).expect(409)).body).toEqual({
    code: "rev_mismatch",
    board: saved,
  });
  const result = await post("accuse", { suspectId: "Vera" });
  expect(result.board).toEqual(saved);
  expect(result.boardReview.bonus).toBe(50);
  expect(result.breakdown.boardBonus).toBe(50);
  expect(result.breakdown.cluePenalties).toBe(-200);
  await agent.get(url).expect(409);
  await other.get(base + "verdict").expect(409);
});
