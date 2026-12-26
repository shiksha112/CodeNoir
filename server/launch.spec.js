import { test, expect, beforeAll, afterAll } from "@jest/globals";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import request from "supertest";
import { readFileSync } from "node:fs";
import User from "./models/User.js";
import Case from "./models/Case.js";
import Attempt from "./models/Attempt.js";
import XpEvent from "./models/XpEvent.js";
import { agentFor } from "./testAgent.js";
import { upsertCase } from "./services/productionSeed.js";
import { cleanupGuests } from "./services/guestCleanupService.js";
import { daily } from "./services/dailyService.js";
import { board } from "./services/leaderboardService.js";
const tutorial = JSON.parse(readFileSync("seed/cases/case-000.json"));
let db, app;
beforeAll(async () => {
  db = await MongoMemoryServer.create();
  Object.assign(process.env, {
    JWT_SECRET: randomUUID(),
    MONGO_URI: db.getUri(),
    CLIENT_URL: "http://localhost:5173",
  });
  app = (await import("./app.js")).default;
  await request(app).get("/readyz").expect(503);
  await mongoose.connect(db.getUri());
  await Promise.all([User.init(), Case.init(), Attempt.init(), XpEvent.init()]);
});
afterAll(async () => {
  await mongoose.disconnect();
  await db?.stop();
});
test("env validation, health and CSRF", async () => {
  const { schema } = await import("./config/env.js");
  expect(
    schema.safeParse({ ...process.env, JWT_SECRET: "short" }).success,
  ).toBe(false);
  await request(app).get("/healthz").expect(200);
  await request(app).get("/readyz").expect(200);
  await request(app).post("/api/auth/guest").send({}).expect(403);
  await request(app)
    .post("/api/auth/guest")
    .set("Cookie", "csrf=" + "a".repeat(64))
    .set("X-CSRF-Token", "wrong")
    .send({})
    .expect(403);
});
test("production upserts leave other cases intact and version only gameplay", async () => {
  await Case.create(tutorial);
  const file = JSON.parse(readFileSync("seed/cases/case-001.json"));
  expect(await upsertCase(file)).toBe("created");
  expect(await upsertCase(file)).toBe("unchanged");
  file.xpReward++;
  expect(await upsertCase(file)).toBe("updated");
  expect((await Case.findOne({ caseId: file.caseId })).contentVersion).toBe(
    file.contentVersion,
  );
  file.xpReward--;
  file.title = "Another title";
  expect(await upsertCase(file)).toBe("updated");
  expect((await Case.findOne({ caseId: file.caseId })).contentVersion).toBe(
    file.contentVersion,
  );
  file.actionPoints++;
  expect(await upsertCase(file)).toBe("updated");
  expect((await Case.findOne({ caseId: file.caseId })).contentVersion).toBe(
    file.contentVersion + 1,
  );
  expect(await Case.countDocuments()).toBe(2);
  expect((await daily()).caseId).toBe(file.caseId);
});
test("guest training, daily exclusion, privacy, public cache and conversion", async () => {
  const a = await agentFor(app),
    guest = (await a.post("/api/auth/guest").send({}).expect(201)).body.data;
  expect(guest.isGuest).toBe(true);
  expect(guest.email).toBeUndefined();
  const userId = new mongoose.Types.ObjectId(guest.id);
  const root = "/api/cases/case-000/";
  for (let i = 0; i < 2; i++) {
    await a
      .post(root + "start")
      .send({})
      .expect(200);
    await a
      .post(root + "clues/c1/inspect")
      .send({})
      .expect(200);
    await a
      .post(root + "clues/c1/hint")
      .send({})
      .expect(200);
    const v = (
      await a
        .post(root + "accuse")
        .send({ suspectId: "Leo" })
        .expect(200)
    ).body.data;
    expect(v.breakdown).toMatchObject({ hintPenalties: 0, timeBonus: 0 });
    expect(v.xpAwarded).toBe(i ? 0 : 50);
  }
  expect(await XpEvent.countDocuments({ userId })).toBe(1);
  const badges = (await User.findById(userId)).badges.map((b) => b.key);
  expect(badges).toContain("trainee");
  expect(badges).not.toContain("first_case");
  const path = "/api/cases/case-001/";
  await a
    .post(path + "start")
    .send({ mode: "daily" })
    .expect(200);
  await a
    .post(path + "accuse?mode=daily")
    .send({ suspectId: "June" })
    .expect(409);
  const file = await Case.findOne({ caseId: "case-001" }).lean();
  for (const k of [file.clues[0], file.clues[2]]) {
    await a
      .post(path + "clues/" + k.id + "/inspect?mode=daily")
      .send({})
      .expect(200);
    await a
      .post(path + "clues/" + k.id + "/answer?mode=daily")
      .send(k.answer)
      .expect(200);
  }
  const dailyResult = (
    await a
      .post(path + "accuse?mode=daily")
      .send({ suspectId: "June" })
      .expect(200)
  ).body.data;
  expect(dailyResult.countsForLeaderboard).toBe(false);
  for (const type of ["daily", "weekly", "alltime"])
    expect(await board(userId, { type, page: 1, limit: 10 })).toMatchObject({
      entries: [],
      me: null,
    });
  await request(app)
    .get("/api/users/" + guest.id + "/profile")
    .expect(404);
  const stats = await request(app).get("/api/public/stats").expect(200);
  expect(stats.body.data).toEqual({
    publishedCases: 1,
    detectives: 0,
    casesSolved: 0,
  });
  expect(stats.headers["cache-control"]).toContain("max-age=300");
  await request(app)
    .get("/api/public/stats")
    .set("If-None-Match", stats.headers.etag)
    .expect(304);
  const rows = (await request(app).get("/api/public/cases-preview")).body.data;
  expect(rows).toHaveLength(1);
  expect(Object.keys(rows[0]).sort()).toEqual([
    "difficulty",
    "tagline",
    "title",
    "topic",
  ]);
  await a.delete("/api/users/me").send({ password: "password1" }).expect(403);
  const info = {
    name: "Alex",
    email: "alex@example.net",
    password: "password1",
  };
  await User.create({ email: "used@example.net", passwordHash: "unused" });
  await a
    .post("/api/auth/guest/upgrade")
    .send({ ...info, email: "used@example.net" })
    .expect(409);
  const upgraded = (
    await a.post("/api/auth/guest/upgrade").send(info).expect(200)
  ).body.data;
  expect(upgraded).toMatchObject({ id: guest.id, isGuest: false, xp: 200 });
  expect(upgraded.expiresAt).toBeUndefined();
  const profile = (await a.get("/api/users/me/profile")).body.data;
  expect(profile.topics.some((x) => x.topic === "Tutorial")).toBe(false);
  expect(
    (await board(userId, { type: "weekly", page: 1, limit: 10 })).me.value,
  ).toBe(150);
  expect(
    (await board(userId, { type: "alltime", page: 1, limit: 10 })).me.value,
  ).toBe(150);
  const exported = await a.get("/api/users/me/export").expect(200);
  expect(exported.body.attempts.length).toBe(3);
  expect(exported.text).not.toMatch(
    /"(passwordHash|tokenVersion|answer|solution|actual)":/,
  );
  await a.delete("/api/users/me").send({ password: info.password }).expect(200);
  expect(await Attempt.countDocuments({ userId })).toBe(0);
  expect(await XpEvent.countDocuments({ userId })).toBe(0);
});
test("expired guest cascade and IP limit", async () => {
  const a = await agentFor(app);
  let g;
  for (let i = 0; i < 4; i++)
    g = (await a.post("/api/auth/guest").send({}).expect(201)).body.data;
  await a.post("/api/auth/guest").send({}).expect(429);
  const userId = g.id;
  await a.post("/api/cases/case-000/start").send({}).expect(200);
  await a
    .post("/api/cases/case-000/accuse")
    .send({ suspectId: "Leo" })
    .expect(200);
  await User.updateOne({ _id: userId }, { $set: { expiresAt: new Date(0) } });
  expect(await cleanupGuests()).toBe(1);
  expect(await Attempt.countDocuments({ userId })).toBe(0);
  expect(await XpEvent.countDocuments({ userId })).toBe(0);
});

test("production expansion preserves existing files and active attempts", async () => {
  const { seeds } = await import("./scripts/economyCheck.js");
  const files = seeds();
  for (const f of files.filter((f) => f.order < 8)) await upsertCase(f);
  const attempt = await Attempt.create({
    userId: new mongoose.Types.ObjectId(),
    caseId: "case-005",
    caseVersion: 1,
    apRemaining: 3,
  });
  const prior = await Case.find().sort({ order: 1 }).lean();
  const active = await Attempt.findById(attempt._id).lean();
  for (const f of files)
    expect(await upsertCase(f)).toBe(f.order < 8 ? "unchanged" : "created");
  for (const f of files) expect(await upsertCase(f)).toBe("unchanged");
  expect(
    await Case.find({ order: { $lt: 8 } })
      .sort({ order: 1 })
      .lean(),
  ).toEqual(prior);
  expect(await Attempt.findById(attempt._id).lean()).toEqual(active);
  expect(
    await Case.countDocuments({ isPublished: true, isTutorial: { $ne: true } }),
  ).toBe(10);
});
