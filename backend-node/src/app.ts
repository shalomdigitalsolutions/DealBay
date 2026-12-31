import fs from "node:fs";
import path from "node:path";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { env } from "./config/env";
import { prisma } from "./config/prisma";
import { cache } from "./lib/cache";
import { errorHandler } from "./middleware/errorHandler";
import { authRouter, usersRouter } from "./modules/accounts/routes";
import { adminAuthSuperRouter } from "./modules/admin_portal/routes_auth_super";
import { adminModulesRouter } from "./modules/admin_portal/routes_modules";
import { advertisementsRouter } from "./modules/advertisements/routes";
import { analyticsRouter } from "./modules/analytics/routes";
import { b2bRouter } from "./modules/b2b/routes";
import { classifiedsRouter } from "./modules/classifieds/routes";
import { commonRouter } from "./modules/common/routes";
import { educationRouter } from "./modules/education/routes";
import { jobsRouter } from "./modules/jobs/routes";
import { matrimonyRouter } from "./modules/matrimony/routes";
import { messagingRouter } from "./modules/messaging/routes";
import { moderationRouter } from "./modules/moderation/routes";
import { notificationsRouter } from "./modules/notifications/routes";
import { paymentsRouter } from "./modules/payments/routes";
import { servicesRouter } from "./modules/services/routes";
import { shoppingRouter } from "./modules/shopping/routes";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.set("json replacer", (_key: string, value: unknown) =>
    typeof value === "bigint" ? Number(value) : value
  );

  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || env.corsOrigins.includes(origin.replace(/\/+$/, ""))) {
          cb(null, true);
          return;
        }
        cb(null, false);
      },
      credentials: true,
    })
  );

  // Preserve raw request body for Razorpay HMAC webhook signature verification
  app.use(
    express.json({
      limit: "2mb",
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );
  app.use(express.urlencoded({ extended: true }));

  // Persistent local uploads (outside build directory; optional Cloudinary override in Milestone 2)
  const uploadDir = path.resolve(env.UPLOAD_DIR);
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
  app.use("/media", express.static(uploadDir, { maxAge: "7d", index: false }));

  // Health & readiness endpoint (NOT rate-limited)
  const healthHandler: express.RequestHandler = async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({
        status: "ok",
        service: "DealBay Node.js API",
        version: "1.0.0",
        database: "connected",
        cache: "in_process_ttl",
        cache_stats: cache.stats(),
        timestamp: new Date().toISOString(),
      });
    } catch {
      res.status(503).json({
        status: "error",
        service: "DealBay Node.js API",
        database: "unreachable",
        timestamp: new Date().toISOString(),
      });
    }
  };
  app.get("/health/", healthHandler);
  app.get("/api/v1/health/", healthHandler);

  // Global rate limiter for API routes (matching Django AnonRateThrottle baseline)
  app.use(
    "/api/v1/",
    rateLimit({
      windowMs: 60_000,
      max: 200,
      standardHeaders: true,
      legacyHeaders: false,
      message: { detail: "Too many requests. Please try again shortly." },
    })
  );

  // Mount ALL 16 migrated DealBay routers (100% Django URL parity)
  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/users", usersRouter);
  app.use("/api/v1/classifieds", classifiedsRouter);
  app.use("/api/v1/messages", messagingRouter);
  app.use("/api/v1/notifications", notificationsRouter);
  app.use("/api/v1/payments", paymentsRouter);
  app.use("/api/v1/advertisements", advertisementsRouter);
  app.use("/api/v1/analytics", analyticsRouter);
  app.use("/api/v1/management", moderationRouter);
  app.use("/api/v1/admin-portal/modules", adminModulesRouter);
  app.use("/api/v1/admin-portal", adminAuthSuperRouter);
  app.use("/api/v1/b2b", b2bRouter);
  app.use("/api/v1/jobs", jobsRouter);
  app.use("/api/v1/matrimony", matrimonyRouter);
  app.use("/api/v1/services", servicesRouter);
  app.use("/api/v1/education", educationRouter);
  app.use("/api/v1/shopping", shoppingRouter);
  app.use("/api/v1", commonRouter);

  // Safe HTTP-triggered Cron endpoint (for Hostinger hPanel URL cron jobs if CLI unavailable)
  app.post("/api/v1/cron/expire-classifieds/", async (req, res, next) => {
    try {
      const secret = String(req.headers["x-cron-secret"] || "");
      if (!env.CRON_SECRET || secret !== env.CRON_SECRET) {
        res.status(401).json({ detail: "Invalid cron secret." });
        return;
      }
      const now = new Date();
      const due = await prisma.classifiedAd.findMany({
        where: { status: "active", expires_at: { not: null, lte: now } },
        select: { id: true, title: true, owner_id: true },
      });
      if (due.length > 0) {
        await prisma.classifiedAd.updateMany({
          where: { id: { in: due.map((d) => d.id) } },
          data: { status: "expired", updated_at: now },
        });
        cache.delete("dealbay:classifieds:active_count");
      }
      res.json({ status: "ok", expired: due.length });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/v1/", (_req, res) => {
    res.json({
      service: "DealBay Node.js API",
      milestone: 4,
      migration_complete: true,
      mounted_modules: [
        "accounts",
        "classifieds",
        "common",
        "messaging",
        "notifications",
        "payments",
        "admin_portal",
        "moderation",
        "analytics",
        "advertisements",
        "b2b",
        "jobs",
        "matrimony",
        "services",
        "education",
        "shopping",
      ],
    });
  });

  app.use((_req, res) => {
    res.status(404).json({ detail: "Not found." });
  });
  app.use(errorHandler);

  return app;
}
