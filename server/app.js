import { fileURLToPath } from "node:url";
import compression from "compression";
import { requests } from "./services/log.js";
import mongoose from "mongoose";
import swagger from "swagger-ui-express";
import account from "./routes/account.js";
import hpp from "hpp";
import { csrf, safeInput } from "./middleware/security.js";
import publicRoutes from "./routes/public.js";
import community from "./routes/community.js";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookies from "cookie-parser";
import env from "./config/env.js";
import limit from "./middleware/rateLimiter.js";
import { missing, errorHandler } from "./middleware/errorHandler.js";
import auth from "./routes/authRoutes.js";
import cases from "./routes/caseRoutes.js";
const large = express.json({ limit: "100kb" }),
  small = express.json({ limit: "16kb" });
const app = express();
app.use(requests, (req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const ms = Date.now() - start;
    if (ms > 500) req.log.warn({ ms }, "Slow request");
  });
  next();
});
app.get("/healthz", (req, res) => res.json({ ok: true }));
app.get("/readyz", async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) throw Error();
    await mongoose.connection.db.admin().ping();
    res.json({ ok: true });
  } catch {
    res.status(503).json({ ok: false });
  }
});
app.set("trust proxy", env.TRUST_PROXY);
app.disable("x-powered-by");
app.set("etag", "strong");
app.use(compression());
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        upgradeInsecureRequests: env.NODE_ENV === "production" ? [] : null,
      },
    },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    strictTransportSecurity:
      env.NODE_ENV === "production" ? { maxAge: 31536000 } : false,
  }),
  (req, res, next) => {
    res.set("Permissions-Policy", "geolocation=(), camera=(), microphone=()");
    next();
  },
  cors({ origin: env.CLIENT_URL, credentials: true }),
  limit(100),
  (req, res, next) =>
    req.method === "PUT" && /^\/api\/cases\/[^/]+\/board\/?$/i.test(req.path)
      ? large(req, res, next)
      : small(req, res, next),
  cookies(),
  csrf,
  safeInput,
  hpp({ checkBody: false }),
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  },
);
app.get("/api/openapi.yaml", (req, res) =>
  res
    .type("application/json")
    .sendFile(fileURLToPath(new URL("./openapi.yaml", import.meta.url))),
);
app.use(
  "/api/docs",
  swagger.serve,
  swagger.setup(null, {
    swaggerOptions: { url: "/api/openapi.yaml", supportedSubmitMethods: [] },
  }),
);
app.use("/api/public", publicRoutes);
app.use("/api/auth", limit(10), auth);
app.use("/api/cases", cases);
app.use("/api/users/me", account);
app.use("/api", community);
app.use(missing, errorHandler);
export default app;
