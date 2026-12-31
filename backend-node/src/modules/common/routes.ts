import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { v2 as cloudinary } from "cloudinary";
import { Router } from "express";
import multer from "multer";
import { env } from "../../config/env";
import { prisma } from "../../config/prisma";
import { cache } from "../../lib/cache";
import { serializeClassifiedAd } from "../../lib/serializers";
import { sanitizeUploadFolder, validateUploadBuffer } from "../../lib/uploads";
import {
  type AuthenticatedRequest,
  isAdminOrModerator,
  optionalAuth,
  requireAdminOrModerator,
  requireAuth,
} from "../../middleware/auth";
import { HttpError } from "../../middleware/errorHandler";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_SIZE_BYTES },
});

const PUBLIC_STATUSES = ["active", "approved", "live", "published"];

export const commonRouter = Router();

commonRouter.post("/upload/", requireAuth, upload.single("file"), async (req: AuthenticatedRequest, res, next) => {
  try {
    const file = req.file;
    if (!file) throw new HttpError(400, "No file provided.");
    const kind = req.body?.kind === "document" ? "document" : "image";
    const folder = sanitizeUploadFolder(req.body?.folder);
    const check = validateUploadBuffer(file.originalname, file.buffer, kind, env.MAX_UPLOAD_SIZE_BYTES);
    if (!check.ok) throw new HttpError(400, check.error);

    if (env.USE_CLOUDINARY) {
      if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
        throw new HttpError(500, "Cloudinary credentials are missing while USE_CLOUDINARY=true.");
      }
      cloudinary.config({
        cloud_name: env.CLOUDINARY_CLOUD_NAME,
        api_key: env.CLOUDINARY_API_KEY,
        api_secret: env.CLOUDINARY_API_SECRET,
        secure: true,
      });
      const secureUrl = await new Promise<string>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder: `dealbay/${folder}`, resource_type: "auto" },
          (err, result) => {
            if (err || !result) reject(err || new Error("Cloudinary upload failed"));
            else resolve(result.secure_url);
          }
        );
        stream.end(file.buffer);
      });
      res.status(201).json({ url: secureUrl });
      return;
    }

    const targetDir = path.join(path.resolve(env.UPLOAD_DIR), folder);
    fs.mkdirSync(targetDir, { recursive: true });
    const filename = `${crypto.randomUUID().replace(/-/g, "")}${check.ext}`;
    fs.writeFileSync(path.join(targetDir, filename), file.buffer);
    res.status(201).json({ url: `/media/${folder}/${filename}` });
  } catch (err) {
    next(err);
  }
});

commonRouter.get("/search/", optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const q = String(req.query.q || "").trim();
    const city = String(req.query.city || "").trim();
    const mod = String(req.query.module || "all").trim().toLowerCase();
    const mask = !req.user;
    const results: Record<string, unknown> = {};

    if (mod === "all" || mod === "classifieds") {
      const ads = await prisma.classifiedAd.findMany({
        where: {
          status: "active",
          ...(q ? { OR: [{ title: { contains: q } }, { description: { contains: q } }, { category: { name: { contains: q } } }] } : {}),
          ...(city ? { OR: [{ city: { contains: city } }, { location: { contains: city } }] } : {}),
        },
        include: { category: true, owner: true },
        orderBy: [{ is_featured: "desc" }, { created_at: "desc" }],
        take: 8,
      });
      results.classifieds = ads.map((a) => serializeClassifiedAd(a, mask));
    }
    if (mod === "all" || mod === "shopping") {
      results.shopping = await prisma.product.findMany({
        where: {
          status: { in: PUBLIC_STATUSES },
          is_deleted: false,
          ...(q ? { OR: [{ title: { contains: q } }, { brand: { contains: q } }, { description: { contains: q } }] } : {}),
          ...(city ? { city: { contains: city } } : {}),
        },
        take: 8,
      });
    }
    if (mod === "all" || mod === "b2b") {
      results.b2b_businesses = await prisma.businessProfile.findMany({
        where: {
          status: { in: PUBLIC_STATUSES },
          ...(q ? { OR: [{ company_name: { contains: q } }, { industry: { contains: q } }] } : {}),
          ...(city ? { city: { contains: city } } : {}),
        },
        take: 6,
      });
      results.b2b_listings = await prisma.b2BListing.findMany({
        where: {
          status: { in: PUBLIC_STATUSES },
          ...(q ? { OR: [{ title: { contains: q } }, { description: { contains: q } }] } : {}),
          ...(city ? { city: { contains: city } } : {}),
        },
        take: 6,
      });
    }
    if (mod === "all" || mod === "jobs") {
      results.jobs = await prisma.job.findMany({
        where: {
          status: { in: PUBLIC_STATUSES },
          is_active: true,
          ...(q ? { OR: [{ title: { contains: q } }, { description: { contains: q } }] } : {}),
          ...(city ? { city: { contains: city } } : {}),
        },
        take: 8,
      });
    }
    if (mod === "all" || mod === "services") {
      results.services = await prisma.service.findMany({
        where: {
          status: { in: PUBLIC_STATUSES },
          ...(q ? { OR: [{ title: { contains: q } }, { description: { contains: q } }] } : {}),
          ...(city ? { city: { contains: city } } : {}),
        },
        take: 8,
      });
    }
    if (mod === "all" || mod === "education") {
      results.education = await prisma.course.findMany({
        where: {
          status: { in: PUBLIC_STATUSES },
          ...(q ? { OR: [{ title: { contains: q } }, { subtitle: { contains: q } }, { description: { contains: q } }] } : {}),
        },
        take: 8,
      });
    }

    res.json({ query: q, city, results });
  } catch (err) {
    next(err);
  }
});

commonRouter.get("/homepage/", async (_req, res, next) => {
  try {
    const ck = "dealbay:homepage:aggregate";
    const cached = cache.get<Record<string, unknown>>(ck);
    if (cached) {
      res.json(cached);
      return;
    }
    const [categories, products, classifieds, businesses, jobs, services, courses, ads] = await Promise.all([
      prisma.classifiedCategory.findMany({ where: { is_active: true }, orderBy: { sort_order: "asc" }, take: 12 }),
      prisma.product.findMany({ where: { status: { in: PUBLIC_STATUSES }, is_deleted: false }, take: 8 }),
      prisma.classifiedAd.findMany({
        where: { status: "active" },
        include: { category: true, owner: true },
        orderBy: [{ is_featured: "desc" }, { created_at: "desc" }],
        take: 8,
      }),
      prisma.businessProfile.findMany({ where: { status: { in: PUBLIC_STATUSES } }, take: 6 }),
      prisma.job.findMany({ where: { status: { in: PUBLIC_STATUSES }, is_active: true }, take: 6 }),
      prisma.service.findMany({ where: { status: { in: PUBLIC_STATUSES } }, take: 6 }),
      prisma.course.findMany({ where: { status: { in: PUBLIC_STATUSES } }, take: 6 }),
      prisma.advertisement.findMany({ where: { status: { in: PUBLIC_STATUSES } }, take: 6 }),
    ]);

    const payload = {
      popular_categories: categories,
      trending_products: products,
      latest_classifieds: classifieds.map((c) => serializeClassifiedAd(c, true)),
      featured_businesses: businesses,
      latest_jobs: jobs,
      featured_matrimony: [],
      popular_services: services,
      trending_courses: courses,
      advertisements: ads,
    };
    cache.set(ck, payload, 60);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

// Support Tickets
commonRouter.get("/support-tickets/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const admin = await isAdminOrModerator(req.user!);
    const rows = await prisma.supportTicket.findMany({
      where: admin ? {} : { user_id: req.user!.id },
      orderBy: { created_at: "desc" },
    });
    res.json({ count: rows.length, results: rows });
  } catch (err) {
    next(err);
  }
});

commonRouter.post("/support-tickets/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const b = req.body || {};
    if (!b.subject || !b.message) throw new HttpError(400, "subject and message are required.");
    const ticket = await prisma.supportTicket.create({
      data: {
        user_id: req.user!.id,
        module: String(b.module || "general"),
        subject: String(b.subject).slice(0, 200),
        message: String(b.message),
        priority: String(b.priority || "normal"),
        status: "open",
        admin_reply: "",
      },
    });
    res.status(201).json(ticket);
  } catch (err) {
    next(err);
  }
});

commonRouter.post("/support-tickets/:id/reply/", requireAuth, requireAdminOrModerator, async (req: AuthenticatedRequest, res, next) => {
  try {
    const reply = String(req.body?.admin_reply || "").trim();
    if (!reply) throw new HttpError(400, "admin_reply is required.");
    const updated = await prisma.supportTicket.update({
      where: { id: BigInt(String(req.params.id)) },
      data: { admin_reply: reply, status: String(req.body?.status || "resolved"), assigned_to_id: req.user!.id },
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// Reports
commonRouter.get("/reports/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const admin = await isAdminOrModerator(req.user!);
    const rows = await prisma.report.findMany({
      where: admin ? {} : { reporter_id: req.user!.id },
      orderBy: { created_at: "desc" },
    });
    res.json({ count: rows.length, results: rows });
  } catch (err) {
    next(err);
  }
});

commonRouter.post("/reports/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const b = req.body || {};
    if (!b.target_type || !b.target_id || !b.reason) {
      throw new HttpError(400, "target_type, target_id, and reason are required.");
    }
    const rep = await prisma.report.create({
      data: {
        reporter_id: req.user!.id,
        module: String(b.module || "classifieds"),
        target_type: String(b.target_type),
        target_id: Number(b.target_id),
        reason: String(b.reason).slice(0, 120),
        details: String(b.details || ""),
        status: "open",
        resolution_note: "",
      },
    });
    res.status(201).json(rep);
  } catch (err) {
    next(err);
  }
});

commonRouter.post("/reports/:id/resolve/", requireAuth, requireAdminOrModerator, async (req: AuthenticatedRequest, res, next) => {
  try {
    const updated = await prisma.report.update({
      where: { id: BigInt(String(req.params.id)) },
      data: {
        status: String(req.body?.status || "action_taken"),
        resolution_note: String(req.body?.resolution_note || ""),
        resolved_by_id: req.user!.id,
      },
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});
