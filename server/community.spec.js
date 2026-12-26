import { test, expect, beforeAll, afterAll } from "@jest/globals";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import { agentFor } from "./testAgent.js";
import { randomUUID } from "node:crypto";
import { clock, dateKey, midnight } from "./utils/calendar.js";
import { streak } from "./services/streakService.js";
import { daily, choose, standing } from "./services/dailyService.js";
import { board } from "./services/leaderboardService.js";
import { profile } from "./services/statsService.js";
import User from "./models/User.js";
import DailyCase from "./models/DailyCase.js";
import Attempt from "./models/Attempt.js";
import Case from "./models/Case.js";
import XpEvent from "./models/XpEvent.js";
let db, agent, user, time;
beforeAll(async () => {
  db = await MongoMemoryServer.create();
  Object.assign(process.env, {
    DAILY_TZ: "UTC",
    MONGO_URI: db.getUri(),
    JWT_SECRET: randomUUID(),
    CLIENT_URL: "http://localhost:5173",
  });
  time = new Date("2026-12-16T10:00:00Z");
  clock.now = () => time;
  await import("./seed/seed.js");
  await mongoose.connect(db.getUri());
  agent = await agentFor((await import("./app.js")).default);
  await agent
    .post("/api/auth/register")
    .send({ name: "New", email: "new@example.org", password: "password1" })
    .expect(201);
  user = await User.findOne();
});
afterAll(async () => {
  await mongoose.disconnect();
  await db?.stop();
});
test("civil dates, streaks and DST", () => {
  const d = new Date("2026-12-16T19:00Z");
  expect(dateKey(d, "Asia/Kolkata")).toBe("2026-12-17");
  expect(dateKey(d, "UTC")).toBe("2026-12-16");
  expect(
    midnight("2026-03-09", "America/New_York") -
      midnight("2026-03-08", "America/New_York"),
  ).toBe(23 * 3600000);
  const u = { streak: 5, lastActiveDate: new Date("2026-12-16T12:00Z") };
  expect(streak(u, d, "Asia/Kolkata")).toBe(6);
  expect(streak(u, d, "UTC")).toBe(5);
  expect(streak(u, new Date("2026-12-20"))).toBe(1);
});
test("curve, determinism and exclusions", () => {
  const cases = ["Rookie", "Detective", "Inspector", "Chief"].map(
    (difficulty, i) => ({ caseId: i, difficulty }),
  );
  for (const [i, id] of [0, 0, 1, 1, 2, 3].entries())
    expect(choose("2026-12-" + (14 + i), cases)).toBe(id);
  expect(choose("2026-12-20", cases)).toBe(
    choose("2026-12-20", cases.reverse()),
  );
  expect(choose("2026-12-16", cases, [0, 1, 2])).toBe(3);
});
test("concurrent selection, bypass, mixed modes, bonus, rollover and ledger", async () => {
  const days = await Promise.all(Array.from({ length: 10 }, () => daily()));
  expect(new Set(days.map((d) => String(d._id))).size).toBe(1);
  expect(await DailyCase.countDocuments()).toBe(1);
  const get = async () => (await agent.get("/api/daily").expect(200)).body.data;
  const today = await get();
  expect(today.case.caseId).toBe("case-005");
  expect(today.status).toBe("new");
  const play = async (id, path, body, status = 200) =>
    (
      await agent
        .post("/api/cases/" + id + "/" + path)
        .send(body)
        .expect(status)
    ).body.data;
  await play("case-001", "start", { mode: "daily" }, 403);
  await play("case-005", "start", { mode: "story" }, 403);
  const id = today.case.caseId;
  const start = () => play(id, "start", { mode: "daily" });
  await start();
  expect((await get()).status).toBe("in_progress");
  await play(id, "clues/c1/inspect?mode=daily", {});
  await play(id, "clues/c1/answer?mode=daily", { optionIndex: 2 });
  await play(id, "clues/c1/answer?mode=daily", { optionIndex: 0 });
  async function gather(caseId, mode, firstSolved = false) {
    const file = await Case.findOne({ caseId }).lean();
    for (const k of firstSolved
      ? [file.clues[2]]
      : [file.clues[0], file.clues[2]]) {
      await play(caseId, "clues/" + k.id + "/inspect?mode=" + mode, {});
      await play(caseId, "clues/" + k.id + "/answer?mode=" + mode, k.answer);
    }
  }
  await play(id, "accuse?mode=daily", { suspectId: "Max" }, 409);
  const solve = async (firstSolved = false) => {
    await gather(id, "daily", firstSolved);
    return play(id, "accuse?mode=daily", { suspectId: "Max" });
  };
  const v = await solve(true);
  expect(v).toMatchObject({
    xpAwarded: today.case.xpReward + 50,
    dailyBonus: 50,
    countsForLeaderboard: true,
  });
  expect((await get()).myResult.rank).toBe(1);
  expect(v.newBadges.length).toBeGreaterThan(0);
  await agent.get("/api/cases/" + id + "/verdict?mode=daily").expect(200);
  await start();
  expect(await solve()).toMatchObject({
    countsForLeaderboard: false,
    xpAwarded: 0,
  });
  await start();
  const story = await play(id, "start", { mode: "story" });
  expect(story.mode).toBe("story");
  time = new Date("2026-12-17T00:00:01Z");
  expect(await solve()).toMatchObject({
    countsForLeaderboard: false,
    dailyBonus: 0,
  });
  await gather(id, "story");
  await play(id, "accuse?mode=story", { suspectId: "Max" });
  await play("case-001", "start", {});
  await gather("case-001", "story");
  await play("case-001", "accuse", { suspectId: "June" });
  expect((await get()).case.caseId).not.toBe(id);
  const u = await User.findById(user._id);
  expect(u.streak).toBe(2);
  expect(u.longestStreak).toBe(2);
  expect(u.xp).toBe(today.case.xpReward + 50 + 150);
  expect(new Set(u.badges.map((b) => b.key)).size).toBe(u.badges.length);
  expect(
    (await XpEvent.find({ userId: u._id })).reduce((n, e) => n + e.amount, 0),
  ).toBe(u.xp);
  const p = await profile(u, true);
  expect(p.skills[3]).toEqual({ label: "Structure Reasoning", score: null });
  // Five correct output answers and one mistake.
  expect(p.skills[0].score).toBe(83);
  expect(p.stats.accuracy).toBe(100);
  expect(p.topics.find((t) => t.topic === "Hashing").earned).toBe(3);
  expect(p.activity["2026-12-16"]).toBe(2);
  expect(p.xpHistory["2026-12-17"]).toBe(150);
  expect(p.avatarSeeds.length).toBe(12);
});
test("public identity, profile validation and privacy", async () => {
  const url = "/api/users/" + user.id + "/profile";
  for (const body of [{ avatarSeed: "invalid" }, { name: "X" }, { xp: 900 }])
    await agent.patch("/api/users/me").send(body).expect(400);
  const pub = (await agent.get(url).expect(200)).body.data;
  expect(JSON.stringify(pub)).not.toMatch(
    /email|passwordHash|"answer"|"replay":|avatarSeeds/,
  );
  await agent
    .patch("/api/users/me")
    .send({ name: "Ghost", leaderboardVisible: false })
    .expect(200);
  expect(Object.keys((await agent.get(url)).body.data).sort()).toEqual([
    "avatarSeed",
    "name",
    "rank",
  ]);
  await agent.get("/api/leaderboard?limit=101").expect(400);
  await agent.get("/api/leaderboard?page=0").expect(400);
});
test("positions, ties, pages, TTL, indexes and skills", async () => {
  const ids = [];
  for (let i = 0; i < 4; i++) {
    const u = await User.create({
      name: "Agent " + i,
      email: i + "@test.org",
      passwordHash: "hidden",
      xp: 600,
      createdAt: new Date(100 + i),
    });
    ids.push(u._id);
    await XpEvent.create({
      userId: u._id,
      attemptId: new mongoose.Types.ObjectId(),
      reason: "case_first_solve",
      amount: 600,
      createdAt: time,
    });
    await Attempt.create({
      userId: u._id,
      caseId: "case-002",
      mode: "daily",
      dailyDateKey: dateKey(time),
      countsForLeaderboard: true,
      apRemaining: 1,
      status: "solved",
      stars: 3,
      timeTaken: [25, 13, 13, 22][i],
      score: [990, 900, 900, 900][i],
      completedAt: new Date(+time + i),
    });
  }
  for (const type of ["daily", "weekly", "alltime"]) {
    const options = { type, page: 1, limit: 2 };
    const b = await board(ids[3], options);
    expect(b.total).toBe(4);
    expect(b.entries.map((e) => String(e.userId))).toEqual(
      ids.slice(0, 2).map(String),
    );
    expect(b.me.position).toBe(4);
    expect(
      (await board(ids[3], { ...options, page: 2 })).entries[0].position,
    ).toBe(3);
    expect(JSON.stringify(b)).not.toMatch(/email|passwordHash|answer|replay/);
    if (type !== "daily")
      expect((await board(user._id, options)).me.position).toBe(5);
  }
  const options = { type: "alltime", limit: 2, page: 1 };
  await User.updateOne({ _id: ids[3] }, { $set: { xp: 999 } });
  expect((await board(ids[3], options)).entries[0].value).toBe(600);
  expect(
    (await board(ids[3], options, new Date(+time + 31000))).entries[0].value,
  ).toBe(999);
  const u = await User.findById(ids[0]);
  await Attempt.create({
    userId: u._id,
    caseId: "case-003",
    status: "failed",
    completedAt: time,
    apRemaining: 0,
  });
  expect((await profile(u, true)).stats.accuracy).toBe(50);
  for (const query of [
    User.find().sort({ xp: -1, createdAt: 1, _id: 1 }),
    XpEvent.find({ createdAt: { $gte: time } }),
    Attempt.find({
      dailyDateKey: dateKey(time),
      countsForLeaderboard: true,
    }).sort({ score: -1, timeTaken: 1, completedAt: 1, userId: 1 }),
  ]) {
    const plan = await query.explain("executionStats");
    expect(JSON.stringify(plan.queryPlanner.winningPlan)).toContain("IXSCAN");
  }
  expect(await Case.countDocuments()).toBe(11);
  await User.updateOne(
    { _id: ids[0] },
    { $set: { leaderboardVisible: false } },
  );
  const day = { type: "daily", page: 1, limit: 2 };
  const hidden = await board(ids[0], day);
  expect(hidden.entries.some((e) => String(e.userId) === String(ids[0]))).toBe(
    false,
  );
  expect(hidden.me.position).toBe(1);
  const runner = await Attempt.findOne({ userId: ids[1] });
  expect(await standing(runner)).toEqual({ total: 3, position: 1 });
  expect((await board(ids[1], day)).me.position).toBe(1);
});

test("abandoned answers never contribute to private or public skill scores", async () => {
  const owner = await User.create({
    name: "Skills",
    email: "skills@example.org",
    passwordHash: "unused",
  });
  const add = (status, correct, wrong) =>
    Attempt.create({
      userId: owner._id,
      caseId: "case-001",
      apRemaining: 2,
      status,
      typeStats: {
        predict_output: { correct, wrong },
        reconstruct: { correct, wrong },
      },
    });
  const skills = async (own) => (await profile(owner, own, time)).skills;
  const empty = await skills(true);
  await add("abandoned", 3, 0);
  expect(await skills(true)).toEqual(empty);
  await add("solved", 1, 0);
  await add("failed", 0, 1);
  const baseline = await skills(true);
  expect(baseline[0].score).toBe(50);
  expect(baseline[3].score).toBe(50);
  await add("abandoned", 0, 8);
  expect(await skills(false)).toEqual(baseline);
});
