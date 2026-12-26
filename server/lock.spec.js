import { test, expect } from "@jest/globals";
import { lockout } from "./middleware/security.js";
import { EventEmitter } from "node:events";
test("fifth failed login locks the email and IP pair", () => {
  const req = { ip: "127.0.0.1", body: { email: "demo@example.org" } };
  for (let i = 0; i < 6; i++) {
    const res = new EventEmitter();
    res.statusCode = 401;
    lockout(req, res, (e) => expect(e?.status).toBe(i === 5 ? 429 : undefined));
    res.emit("finish");
  }
  lockout({ ...req, ip: "127.0.0.2" }, new EventEmitter(), (e) =>
    expect(e).toBeUndefined(),
  );
});
