import fs from "node:fs";
import path from "node:path";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { loadSession } from "./middleware/auth";
import { createPgStore } from "./pg-store";
import { createAdminRouter } from "./routes/admin";
import { createPublicRouter } from "./routes/public";
import { createAuthRouter } from "./routes/auth";
import { createStaffRequestsRouter } from "./routes/staff-requests";
import type { Store } from "./store";

export function createApp(store: Store = createPgStore()) {
  const app = express();

  // Behind the platform's reverse proxy: trust one hop so req.ip, req.secure and rate limits are right.
  app.set("trust proxy", 1);
  app.use(helmet({ hsts: { maxAge: 31536000, includeSubDomains: true } }));
  app.use(cors());
  // KEEP THIS. One log line per request (status code + responseTime) is where the workspace's
  // Monitoring tab reads requests per second, error rate and response time from. Removing it,
  // or turning it off in production, empties those charts. Don't log bodies, cookies or
  // Authorization headers.
  app.use(
    pinoHttp({
      // Whitelist the fields that are logged: the default serializers would add every request
      // header (cookie, authorization) and the full url including the query string.
      serializers: {
        req: (req: { id?: unknown; method?: string; url?: string }) => ({
          id: req.id,
          method: req.method,
          url: (req.url ?? "").split("?")[0],
        }),
        res: (res: { statusCode?: number }) => ({ statusCode: res.statusCode }),
      },
      customSuccessObject: (_req, res, val) => ({ status: res.statusCode, durationMs: Math.round(val.responseTime) }),
      customErrorObject: (_req, res, _err, val) => ({ status: res.statusCode, durationMs: Math.round(val.responseTime) }),
    }),
  );
  app.use(express.json());
  app.use(cookieParser());
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 300,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      skip: (req) => req.path === "/api/health" || (req.method === "POST" && req.path === "/api/requests"),
    }),
  );

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use(loadSession(store));
  app.use("/api/auth", createAuthRouter(store));
  app.use("/api/admin", createAdminRouter(store));
  app.use("/api/staff/requests", createStaffRequestsRouter(store));
  app.use("/api", createPublicRouter(store));

  // In production, serve the built web client from the same process.
  const clientDist = path.resolve(process.cwd(), "../web/dist");
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.use((_req, res) => {
      res.sendFile(path.join(clientDist, "index.html"));
    });
  }

  app.use((_err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(500).json({ error: "Something went wrong" });
  });

  return app;
}
