import pino from "pino";
import http from "pino-http";
import { randomUUID } from "node:crypto";
import env from "../config/env.js";
export const log = pino({
  enabled: env.NODE_ENV !== "test",
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      'res.headers["set-cookie"]',
      "password",
      "email",
      "*.password",
      "*.email",
    ],
    remove: true,
  },
});
export const requests = http({
  logger: log,
  genReqId(req, res) {
    const id = randomUUID();
    res.setHeader("X-Request-ID", id);
    return id;
  },
  serializers: {
    req: (r) => ({ id: r.id, method: r.method }),
    res: (r) => ({ status: r.statusCode }),
    err: (e) => ({ type: e.type }),
  },
  customLogLevel(req, res, err) {
    return err || res.statusCode >= 500
      ? "error"
      : res.statusCode >= 400
        ? "warn"
        : "info";
  },
});
let sentry;
if (env.SENTRY_DSN) {
  sentry = await import("@sentry/node");
  sentry.init({
    dsn: env.SENTRY_DSN,
    sampleRate: 0.1,
    sendDefaultPii: false,
    defaultIntegrations: false,
    beforeSend: (e) => ({
      event_id: e.event_id,
      timestamp: e.timestamp,
      level: "error",
      message: "CodeNoir API exception",
      tags: { requestId: e.tags?.requestId },
    }),
  });
}
export const capture = (err, id) =>
  sentry?.captureException(err, { tags: { requestId: id } });
