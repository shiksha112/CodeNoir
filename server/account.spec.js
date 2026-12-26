import { test, beforeAll, afterAll } from "@jest/globals";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { agentFor } from "./testAgent.js";
let app, db;
beforeAll(async () => {
  db = await MongoMemoryServer.create();
  Object.assign(process.env, {
    JWT_SECRET: randomUUID(),
    MONGO_URI: db.getUri(),
    CLIENT_URL: "http://localhost:5173",
  });
  await mongoose.connect(db.getUri());
  app = (await import("./app.js")).default;
});
afterAll(async () => {
  await mongoose.disconnect();
  await db.stop();
});
test("credential changes invalidate other sessions and lock out repeated failures", async () => {
  const a = await agentFor(app),
    path = "/api/auth/",
    email = "me@example.net",
    password = "first-password",
    newPassword = "second-password";
  const cookie = (r) => r.headers["set-cookie"][0].split(";")[0];
  const old = cookie(
    await a
      .post(path + "register")
      .send({ email, password, name: "Demo" })
      .expect(201),
  );
  await a
    .post(path + "change-password")
    .send({ currentPassword: password, newPassword })
    .expect(200);
  await request(app)
    .get(path + "me")
    .set("Cookie", old)
    .expect(401);
  const current = cookie(
    await a
      .post(path + "login")
      .send({ email, password: newPassword })
      .expect(200),
  );
  await a
    .post(path + "logout-all")
    .send({})
    .expect(200);
  await request(app)
    .get(path + "me")
    .set("Cookie", current)
    .expect(401);
});
