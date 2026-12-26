import { test, expect, beforeAll, afterAll, beforeEach } from "@jest/globals";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { seeds } from "./scripts/economyCheck.js";
import Attempt from "./models/Attempt.js";
import Case from "./models/Case.js";
import DailyCase from "./models/DailyCase.js";
import {
  revalidate,
  choose,
  daily,
  today,
  schedule,
} from "./services/dailyService.js";
import { getDailyKey, shift } from "./utils/calendar.js";
import { ranks } from "./services/rankService.js";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const now = new Date("2026-12-16T18:29:59.999Z");
const files = seeds();
let db;
beforeAll(async () => {
  db = await MongoMemoryServer.create();
  await mongoose.connect(db.getUri());
  await Case.insertMany([
    ...files,
    { ...files[1], caseId: "hidden", order: 99, isPublished: false },
  ]);
});
beforeEach(async () => {
  await DailyCase.deleteMany({});
  await Attempt.deleteMany({});
});
afterAll(async () => {
  await mongoose.disconnect();
  await db?.stop();
});

test("IST midnight changes the shared file, UTC midnight keeps it", async () => {
  const user = new mongoose.Types.ObjectId();
  const a = await today(user, now);
  expect(a.dateKey).toBe("2026-12-16");
  expect(a.resetsAt.toISOString()).toBe("2026-12-16T18:30:00.000Z");
  const b = await today(user, a.resetsAt);
  expect(b.dateKey).toBe("2026-12-17");
  expect(b.case.caseId).not.toBe(a.case.caseId);
  for (const time of ["2026-12-16T23:59:59Z", "2026-12-17T00:00:00Z"]) {
    const other = await today(new mongoose.Types.ObjectId(), new Date(time));
    expect(other.dateKey).toBe(b.dateKey);
    expect(other.case.caseId).toBe(b.case.caseId);
  }
});
test("60 IST days match fresh nearest difficulty and exclude hidden files", async () => {
  const first = await schedule({ now, days: 60 });
  expect(await DailyCase.countDocuments()).toBe(0);
  const stored = await schedule({ now, days: 60, persist: true });
  expect(stored.map((r) => r.caseId)).toEqual(first.map((r) => r.caseId));
  let fallback = false;
  for (const [i, row] of stored.entries()) {
    const target = [null, 0, 0, 1, 1, 2, 3][new Date(row.dateKey).getUTCDay()];
    const last = stored.slice(Math.max(0, i - 3), i).map((r) => r.caseId);
    const pool = files.filter(
      (f) => f.isPublished && !f.isTutorial && !last.includes(f.caseId),
    );
    const gap = (f) =>
      target === null ? 0 : Math.abs(ranks.indexOf(f.difficulty) - target);
    expect(pool.map((f) => f.caseId)).toContain(row.caseId);
    expect(gap(row.case)).toBe(Math.min(...pool.map(gap)));
    if (gap(row.case) > 0) fallback = true;
  }
  expect(fallback).toBe(true);
});
test("startup and concurrent first requests agree, missing dates refill", async () => {
  const [rows, ...requests] = await Promise.all([
    schedule({ now, persist: true }),
    ...Array.from({ length: 10 }, () => daily(now)),
  ]);
  expect(await DailyCase.countDocuments()).toBe(8);
  expect(new Set(requests.map((r) => String(r._id)))).toEqual(
    new Set([String(rows[0]._id)]),
  );
  await DailyCase.deleteOne({ dateKey: rows[0].dateKey });
  expect((await daily(now)).caseId).toBe(rows[0].caseId);
  await DailyCase.updateOne({ dateKey: rows[0].dateKey }, { caseId: "hidden" });
  await expect(daily(now)).rejects.toThrow(/unavailable/);
  expect((await DailyCase.findOne({ dateKey: rows[0].dateKey })).caseId).toBe(
    "hidden",
  );
});
test("small pools relax oldest first and never select unpublished or training files", () => {
  const key = getDailyKey(now);
  const [a, b] = files.slice(1, 3);
  const pool = [a, b, files[0], { ...a, caseId: "hidden", isPublished: false }];
  expect(choose(key, pool, [a.caseId, b.caseId])).toBe(a.caseId);
  expect(choose(key, [a], [a.caseId])).toBe(a.caseId);
  expect(() => choose(key, [files[0], pool[3]])).toThrow(/published/);
});
test("single future override protects adjacent dates and other records", async () => {
  const now = new Date("2099-12-16T12:00Z");
  const rows = await schedule({ now, persist: true });
  const dateKey = shift(getDailyKey(now), 4);
  const run = (caseId) => schedule({ now, override: { dateKey, caseId } });
  await expect(run("hidden")).rejects.toThrow(/published/);
  await expect(run(rows[3].caseId)).rejects.toThrow(/repeat/);
  await expect(run(rows[5].caseId)).rejects.toThrow(/repeat/);
  const alternative = files.find(
    (f) => !f.isTutorial && !rows.some((r) => r.caseId === f.caseId),
  );
  await run(alternative.caseId);
  const after = await schedule({ now, persist: true });
  expect(after.map((r) => r.caseId)).toEqual(
    rows.map((r, i) => (i === 4 ? alternative.caseId : r.caseId)),
  );
});
test("preview CLI reads fourteen dates without creating records", async () => {
  const { stdout } = await promisify(execFile)(
    process.execPath,
    ["scripts/dailyPreview.js", "--days", "14"],
    {
      env: {
        ...process.env,
        MONGO_URI: db.getUri(),
        JWT_SECRET: "x".repeat(48),
        CLIENT_URL: "http://localhost:5173",
      },
    },
  );
  expect(stdout.match(/forecast/g)).toHaveLength(14);
  expect(await DailyCase.countDocuments()).toBe(0);
});

const thursday = new Date("2099-12-24T18:29:59.999Z");
const addDays = (pairs) =>
  DailyCase.insertMany(
    pairs.map(([day, caseId]) => ({
      dateKey: "2099-12-" + day,
      caseId,
      createdAt: thursday,
    })),
  );
const repair = () => revalidate({ now: thursday, apply: true });
const snapshot = () => DailyCase.find().sort({ dateKey: 1 }).lean();

test("dry run and in-place Friday and Saturday repairs honor topics, future reservations and IST rollover", async () => {
  await addDays([
    [27, "case-009"],
    [26, "case-006"],
    [25, "case-007"],
    [24, "hidden"],
    [23, "missing"],
  ]);
  const before = await snapshot();
  const preview = await revalidate({ now: thursday });
  expect(preview.map((r) => [r.dateKey, r.newCase])).toEqual([
    ["2099-12-25", "case-008"],
    ["2099-12-26", "case-010"],
  ]);
  expect(await snapshot()).toEqual(before);
  expect(
    (await revalidate({ now: new Date(+thursday + 1) })).map((r) => r.dateKey),
  ).toEqual(["2099-12-26"]);
  expect(await repair()).toEqual(preview);
  expect(await snapshot()).toEqual(
    before.map((r) => ({
      ...r,
      caseId: preview.find((p) => p.dateKey === r.dateKey)?.newCase ?? r.caseId,
    })),
  );
  expect(await repair()).toEqual([]);
});

test("attempted dates are locked even for abandoned attempts and withdrawn cases", async () => {
  await addDays([
    [25, "hidden"],
    [26, "missing"],
  ]);
  const a = await Attempt.create({
    userId: new mongoose.Types.ObjectId(),
    caseId: "hidden",
    dailyDateKey: "2099-12-25",
    mode: "daily",
    status: "abandoned",
    apRemaining: 0,
  });
  expect((await repair()).map((r) => r.dateKey)).toEqual(["2099-12-26"]);
  expect((await snapshot())[0].caseId).toBe("hidden");
  expect(await Attempt.findById(a._id).lean()).toEqual(a.toObject());
});

test("three calendar days block repeats, day four is allowed and no match stays unchanged", async () => {
  await addDays([
    [22, "case-008"],
    [25, "case-001"],
    [28, "case-001"],
    [29, "case-008"],
  ]);
  const plan = await repair();
  expect(plan[0]).toMatchObject({ dateKey: "2099-12-25", newCase: null });
  expect(plan[1].reason).toMatch(/Repeat/);
  expect((await snapshot())[1].caseId).toBe("case-001");
  expect((await repair()).filter((r) => r.newCase)).toEqual([]);
  await DailyCase.deleteMany({});
  await addDays([
    [21, "case-008"],
    [25, "case-001"],
  ]);
  expect((await repair())[0].newCase).toBe("case-008");
});

test("wrong topic rejected and later repairs free earlier candidates in one run", async () => {
  await Case.create({
    ...files[8],
    caseId: "wrong",
    difficulty: "Inspector",
    topic: "Array",
  });
  await addDays([
    [25, "wrong"],
    [26, "case-008"],
  ]);
  expect((await repair())[0].newCase).toBe("case-008");
  expect(await repair()).toEqual([]);
});

test("publication changes recheck eligibility and CLI defaults to read-only", async () => {
  await addDays([[25, "case-008"]]);
  const before = await snapshot();
  await Case.updateOne(
    { caseId: "case-008" },
    { $set: { isPublished: false } },
  );
  try {
    expect(await repair()).toEqual([
      expect.objectContaining({
        newCase: null,
        reason: expect.stringMatching(/unpublished/),
      }),
    ]);
    await Case.create({
      ...files[8],
      caseId: "new-tree",
      difficulty: "Inspector",
      topic: "Tree",
      isPublished: true,
    });
    const { stdout } = await promisify(execFile)(
      process.execPath,
      ["scripts/dailyRevalidate.js"],
      {
        env: {
          ...process.env,
          MONGO_URI: db.getUri(),
          JWT_SECRET: "x".repeat(48),
          CLIENT_URL: "http://localhost:5173",
        },
      },
    );
    expect(stdout).toContain("DRY RUN 1 changes");
    expect(stdout).toContain("new-tree");
    expect(await snapshot()).toEqual(before);
    expect((await repair())[0].newCase).toBe("new-tree");
    expect(await repair()).toEqual([]);
  } finally {
    await Case.deleteOne({ caseId: "new-tree" });
    await Case.updateOne(
      { caseId: "case-008" },
      { $set: { isPublished: true } },
    );
  }
});
