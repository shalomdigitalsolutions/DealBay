import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma";
import { logAdminActivity, PUBLIC_STATUSES } from "../../lib/adminRbac";
import { cache } from "../../lib/cache";
import { type AuthenticatedRequest, isAdminOrModerator, optionalAuth, requireAdminOrModerator, requireAuth } from "../../middleware/auth";
import { HttpError } from "../../middleware/errorHandler";

function serializeAd(ad: {
  id: bigint;
  title: string;
  subtitle: string;
  badge_text: string;
  cta_label: string;
  image_url: string;
  target_url: string;
  placement: string;
  module: string;
  status: string;
  starts_at: Date | null;
  ends_at: Date | null;
  created_by_id: bigint;
  created_at: Date;
}) {
  return {
    id: Number(ad.id),
    title: ad.title,
    subtitle: ad.subtitle,
    badge_text: ad.badge_text,
    cta_label: ad.cta_label,
    image_url: ad.image_url,
    target_url: ad.target_url,
    placement: ad.placement,
    module: ad.module,
    status: ad.status,
    starts_at: ad.starts_at,
    ends_at: ad.ends_at,
    created_by: Number(ad.created_by_id),
    created_at: ad.created_at,
  };
}

const createAdSchema = z.object({
  title: z.string().trim().min(2).max(160),
  subtitle: z.string().trim().max(255).optional().default(""),
  badge_text: z.string().trim().max(50).optional().default(""),
  cta_label: z.string().trim().max(50).optional().default("Explore Now"),
  image_url: z.string().trim().min(1).max(500),
  target_url: z.string().trim().min(1).max(300),
  placement: z.enum(["hero", "homepage_banner", "module_sidebar"]).optional().default("homepage_banner"),
  module: z.string().trim().max(40).optional().default("all"),
  starts_at: z.string().datetime().optional().nullable(),
  ends_at: z.string().datetime().optional().nullable(),
});

export const advertisementsRouter = Router();

advertisementsRouter.get("/", optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const admin = req.user ? await isAdminOrModerator(req.user) : false;
    const mine = req.query.mine === "1";
    const placement = String(req.query.placement || "").trim();
    const mod = String(req.query.module || "").trim();

    let where: Record<string, unknown> = {};
    if (admin && !mine) {
      if (placement) where.placement = placement;
      if (mod) where.module = mod;
    } else if (req.user && mine) {
      where.created_by_id = req.user.id;
    } else {
      where = { status: { in: PUBLIC_STATUSES } };
      if (placement) where.placement = placement;
      if (mod) where.module = { in: [mod, "all"] };
    }

    const rows = await prisma.advertisement.findMany({ where, orderBy: { created_at: "desc" } });
    res.json({ count: rows.length, results: rows.map(serializeAd) });
  } catch (err) {
    next(err);
  }
});

advertisementsRouter.get("/:id/", optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const id = BigInt(String(req.params.id));
    const ad = await prisma.advertisement.findUnique({ where: { id } });
    if (!ad) throw new HttpError(404, "Advertisement not found.");
    const admin = req.user ? await isAdminOrModerator(req.user) : false;
    const isOwner = req.user && ad.created_by_id === req.user.id;
    if (!PUBLIC_STATUSES.includes(ad.status) && !admin && !isOwner) {
      throw new HttpError(404, "Advertisement not found.");
    }
    res.json(serializeAd(ad));
  } catch (err) {
    next(err);
  }
});

advertisementsRouter.post("/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = createAdSchema.parse(req.body);
    const admin = await isAdminOrModerator(req.user!);
    const statusVal = admin ? "published" : "pending_review";
    const ad = await prisma.advertisement.create({
      data: {
        title: parsed.title,
        subtitle: parsed.subtitle,
        badge_text: parsed.badge_text,
        cta_label: parsed.cta_label,
        image_url: parsed.image_url,
        target_url: parsed.target_url,
        placement: parsed.placement,
        module: parsed.module,
        status: statusVal,
        starts_at: parsed.starts_at ? new Date(parsed.starts_at) : null,
        ends_at: parsed.ends_at ? new Date(parsed.ends_at) : null,
        created_by_id: req.user!.id,
      },
    });
    cache.delete("dealbay:homepage:aggregate");
    if (admin) {
      await logAdminActivity({
        actorId: req.user!.id,
        moduleCode: parsed.module === "all" ? "global" : parsed.module,
        action: "advertisement_created",
        targetType: "advertisement",
        targetId: ad.id,
        description: `Created advertisement: ${ad.title}`,
        req,
      }).catch(() => {});
    }
    res.status(201).json(serializeAd(ad));
  } catch (err) {
    next(err);
  }
});

advertisementsRouter.patch("/:id/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const id = BigInt(String(req.params.id));
    const existing = await prisma.advertisement.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, "Advertisement not found.");
    const admin = await isAdminOrModerator(req.user!);
    if (existing.created_by_id !== req.user!.id && !admin) {
      throw new HttpError(403, "Not authorized to update this advertisement.");
    }
    const b = req.body || {};
    const updated = await prisma.advertisement.update({
      where: { id },
      data: {
        ...(b.title !== undefined ? { title: String(b.title).trim().slice(0, 160) } : {}),
        ...(b.subtitle !== undefined ? { subtitle: String(b.subtitle).trim().slice(0, 255) } : {}),
        ...(b.badge_text !== undefined ? { badge_text: String(b.badge_text).trim().slice(0, 50) } : {}),
        ...(b.cta_label !== undefined ? { cta_label: String(b.cta_label).trim().slice(0, 50) } : {}),
        ...(b.image_url !== undefined ? { image_url: String(b.image_url).trim().slice(0, 500) } : {}),
        ...(b.target_url !== undefined ? { target_url: String(b.target_url).trim().slice(0, 300) } : {}),
        ...(b.placement !== undefined ? { placement: String(b.placement).trim() } : {}),
        ...(b.module !== undefined ? { module: String(b.module).trim() } : {}),
        ...(b.starts_at !== undefined ? { starts_at: b.starts_at ? new Date(b.starts_at) : null } : {}),
        ...(b.ends_at !== undefined ? { ends_at: b.ends_at ? new Date(b.ends_at) : null } : {}),
        // Only admins can directly change advertisement status
        ...(admin && b.status !== undefined ? { status: String(b.status).trim() } : {}),
      },
    });
    cache.delete("dealbay:homepage:aggregate");
    res.json(serializeAd(updated));
  } catch (err) {
    next(err);
  }
});

advertisementsRouter.post("/:id/status/", requireAuth, requireAdminOrModerator, async (req: AuthenticatedRequest, res, next) => {
  try {
    const id = BigInt(String(req.params.id));
    const allowed = new Set(["pending_review", "published", "approved", "paused", "rejected"]);
    const nextStatus = String(req.body?.status || "").trim();
    if (!allowed.has(nextStatus)) throw new HttpError(400, "Invalid advertisement status.");
    const updated = await prisma.advertisement.update({
      where: { id },
      data: { status: nextStatus },
    });
    cache.delete("dealbay:homepage:aggregate");
    await logAdminActivity({
      actorId: req.user!.id,
      moduleCode: updated.module === "all" ? "global" : updated.module,
      action: `advertisement_${nextStatus}`,
      targetType: "advertisement",
      targetId: updated.id,
      description: `Set advertisement '${updated.title}' status to ${nextStatus}`,
      req,
    }).catch(() => {});
    res.json(serializeAd(updated));
  } catch (err) {
    next(err);
  }
});

advertisementsRouter.delete("/:id/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const id = BigInt(String(req.params.id));
    const existing = await prisma.advertisement.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, "Advertisement not found.");
    const admin = await isAdminOrModerator(req.user!);
    if (existing.created_by_id !== req.user!.id && !admin) {
      throw new HttpError(403, "Not authorized to delete this advertisement.");
    }
    await prisma.advertisement.delete({ where: { id } });
    cache.delete("dealbay:homepage:aggregate");
    if (admin) {
      await logAdminActivity({
        actorId: req.user!.id,
        moduleCode: existing.module === "all" ? "global" : existing.module,
        action: "advertisement_deleted",
        targetType: "advertisement",
        targetId: id,
        description: `Deleted advertisement: ${existing.title}`,
        req,
      }).catch(() => {});
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
