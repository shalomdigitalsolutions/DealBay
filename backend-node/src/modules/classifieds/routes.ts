import { Prisma } from "@prisma/client";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { prisma } from "../../config/prisma";
import { cache } from "../../lib/cache";
import { notifyUser } from "../../lib/notify";
import { decodeCursor, encodeCursor, parsePageParams } from "../../lib/pagination";
import { serializeClassifiedAd, slugify } from "../../lib/serializers";
import {
  type AuthenticatedRequest,
  hasModuleAdminAccess,
  optionalAuth,
  requireAuth,
} from "../../middleware/auth";
import { HttpError } from "../../middleware/errorHandler";

const contactLimiter = rateLimit({
  windowMs: 60_000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { detail: "Too many seller contact requests. Please wait a minute." },
});

const FT_UNSAFE = /[+\-><()~*"@]+/g;

function buildFulltextQuery(search: string): string {
  const tokens = search
    .replace(FT_UNSAFE, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 3);
  if (tokens.length === 0) return "";
  return tokens.map((t) => `+${t}*`).join(" ");
}

function buildCursorWhere(cursor: { f?: number; t?: string; p?: string; v?: number; id: number }, sort: string): Prisma.ClassifiedAdWhereInput {
  if (sort === "price_asc" && cursor.p !== undefined) {
    return {
      OR: [
        { price: { gt: Number(cursor.p) } },
        { price: Number(cursor.p), id: { lt: BigInt(cursor.id) } },
      ],
    };
  }
  if (sort === "price_desc" && cursor.p !== undefined) {
    return {
      OR: [
        { price: { lt: Number(cursor.p) } },
        { price: Number(cursor.p), id: { lt: BigInt(cursor.id) } },
      ],
    };
  }
  if (sort === "popular" && cursor.v !== undefined) {
    return {
      OR: [
        { views_count: { lt: cursor.v } },
        { views_count: cursor.v, id: { lt: BigInt(cursor.id) } },
      ],
    };
  }
  if (cursor.f !== undefined && cursor.t) {
    const ts = new Date(cursor.t);
    if (cursor.f === 1) {
      return {
        OR: [
          { is_featured: false },
          { is_featured: true, created_at: { lt: ts } },
          { is_featured: true, created_at: ts, id: { lt: BigInt(cursor.id) } },
        ],
      };
    }
    return {
      OR: [
        { is_featured: false, created_at: { lt: ts } },
        { is_featured: false, created_at: ts, id: { lt: BigInt(cursor.id) } },
      ],
    };
  }
  return {};
}

function buildNextCursor(ad: { id: bigint; is_featured: boolean; created_at: Date; price: unknown; views_count: number }, sort: string): string {
  if (sort === "price_asc" || sort === "price_desc") {
    return encodeCursor({ p: String(ad.price), id: Number(ad.id) });
  }
  if (sort === "popular") {
    return encodeCursor({ v: ad.views_count, id: Number(ad.id) });
  }
  return encodeCursor({ f: ad.is_featured ? 1 : 0, t: ad.created_at.toISOString(), id: Number(ad.id) });
}

function buildOrderBy(sort: string): Prisma.ClassifiedAdOrderByWithRelationInput[] {
  if (sort === "price_asc") return [{ price: "asc" }, { id: "desc" }];
  if (sort === "price_desc") return [{ price: "desc" }, { id: "desc" }];
  if (sort === "popular") return [{ views_count: "desc" }, { id: "desc" }];
  return [{ is_featured: "desc" }, { created_at: "desc" }, { id: "desc" }];
}

async function resolveAdByKey(key: string) {
  const isNum = /^\d+$/.test(key);
  return prisma.classifiedAd.findFirst({
    where: isNum ? { id: BigInt(key) } : { slug: key },
    include: { category: true, owner: true },
  });
}

async function canManageAd(user: AuthenticatedRequest["user"], ownerId: bigint | null): Promise<boolean> {
  if (!user) return false;
  if (ownerId !== null && ownerId === user.id) return true;
  return hasModuleAdminAccess(user, "classifieds");
}

const createAdSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(3),
  price: z.coerce.number().min(0),
  is_negotiable: z.boolean().optional().default(true),
  category: z.coerce.number().int().positive(),
  condition: z.enum(["new", "like_new", "good", "fair"]).default("good"),
  location: z.string().trim().min(2).max(160),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional().default("India"),
  seller_name: z.string().trim().max(120).optional(),
  seller_phone: z.string().min(10),
  seller_type: z.string().trim().max(40).optional().default("Individual"),
  images: z.array(z.string()).max(5).optional().default([]),
});

export const classifiedsRouter = Router();

classifiedsRouter.get("/categories/", async (_req, res, next) => {
  try {
    const key = "dealbay:classifieds:categories";
    const cached = cache.get<unknown[]>(key);
    if (cached) {
      res.json(cached);
      return;
    }
    const cats = await prisma.classifiedCategory.findMany({
      where: { is_active: true },
      orderBy: [{ sort_order: "asc" }, { name: "asc" }],
      select: { id: true, name: true, slug: true, icon: true, description: true },
    });
    cache.set(key, cats, 600);
    res.json(cats);
  } catch (err) {
    next(err);
  }
});

classifiedsRouter.get("/ads/", optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const mine = req.query.mine === "1";
    const where: Prisma.ClassifiedAdWhereInput = {};

    if (mine) {
      if (!req.user) throw new HttpError(401, "Authentication required.");
      where.owner_id = req.user.id;
      const st = String(req.query.status || "").trim();
      if (st && st !== "all") where.status = st;
    } else {
      where.status = "active";
    }

    const search = String(req.query.search || "").trim();
    const category = String(req.query.category || "").trim();
    const location = String(req.query.location || req.query.city || "").trim();
    const condition = String(req.query.condition || "").trim();
    const minPrice = req.query.min_price !== undefined && req.query.min_price !== "" ? Number(req.query.min_price) : undefined;
    const maxPrice = req.query.max_price !== undefined && req.query.max_price !== "" ? Number(req.query.max_price) : undefined;
    const sort = String(req.query.sort || "newest").trim();
    const cursorToken = String(req.query.cursor || "").trim();
    const isFiltered = Boolean(
      search || (category && category !== "all") || location || (condition && condition !== "all") || minPrice !== undefined || maxPrice !== undefined
    );

    if (search) {
      const ft = !mine ? buildFulltextQuery(search) : "";
      if (ft) {
        // Use MySQL FULLTEXT index ft_cls_title_desc for fast selective search
        const ftRows = await prisma.$queryRaw<{ id: bigint }[]>`
          SELECT id FROM classified_ads
          WHERE status = 'active' AND MATCH(title, description) AGAINST (${ft} IN BOOLEAN MODE)
          LIMIT 2000
        `;
        if (ftRows.length === 0) {
          res.json({ results: [], count: 0, page: 1, page_size: 24, total_pages: 1, has_more: false, next_cursor: null });
          return;
        }
        where.id = { in: ftRows.map((r) => r.id) };
      } else {
        where.OR = [
          { title: { contains: search } },
          { description: { contains: search } },
          { location: { contains: search } },
          { city: { contains: search } },
          { category: { name: { contains: search } } },
        ];
      }
    }

    if (category && category !== "all") {
      if (/^\d+$/.test(category)) where.category_id = BigInt(category);
      else where.category = { slug: category };
    }

    if (location) {
      if (!location.includes(",")) {
        where.city = { in: Array.from(new Set([location, location.charAt(0).toUpperCase() + location.slice(1).toLowerCase()])) };
      } else {
        where.AND = [
          ...((Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : []) as Prisma.ClassifiedAdWhereInput[]),
          { OR: [{ location: { contains: location } }, { city: { contains: location } }, { state: { contains: location } }] },
        ];
      }
    }

    if (condition && condition !== "all") where.condition = condition;
    if (minPrice !== undefined && Number.isFinite(minPrice)) {
      where.price = { ...((where.price as Prisma.DecimalFilter) || {}), gte: minPrice };
    }
    if (maxPrice !== undefined && Number.isFinite(maxPrice)) {
      where.price = { ...((where.price as Prisma.DecimalFilter) || {}), lte: maxPrice };
    }

    const { page, pageSize, skip } = parsePageParams(req.query as Record<string, unknown>, 24, 100);
    const orderBy = buildOrderBy(sort);
    const mask = !req.user && !mine;

    // Keyset / cursor pagination mode with two-step deferred join
    if (cursorToken || req.query.pagination === "cursor") {
      if (cursorToken) {
        const decoded = decodeCursor(cursorToken);
        if (!decoded) throw new HttpError(400, "Invalid pagination cursor.");
        const curWhere = buildCursorWhere(decoded, sort);
        where.AND = [
          ...((Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : []) as Prisma.ClassifiedAdWhereInput[]),
          curWhere,
        ];
      }
      const idRows = await prisma.classifiedAd.findMany({
        where,
        orderBy,
        take: pageSize + 1,
        select: { id: true },
      });
      const hasMore = idRows.length > pageSize;
      const pageIds = idRows.slice(0, pageSize).map((r) => r.id);
      const hydrated = pageIds.length
        ? await prisma.classifiedAd.findMany({
            where: { id: { in: pageIds } },
            include: { category: true, owner: true },
          })
        : [];
      const map = new Map(hydrated.map((a) => [a.id.toString(), a]));
      const ordered = pageIds.map((id) => map.get(id.toString())).filter((x): x is NonNullable<typeof x> => Boolean(x));
      const nextCursor = hasMore && ordered.length ? buildNextCursor(ordered[ordered.length - 1], sort) : null;

      res.json({
        results: ordered.map((a) => serializeClassifiedAd(a, mask)),
        count: cursorToken ? null : ordered.length,
        page_size: pageSize,
        has_more: hasMore,
        next_cursor: nextCursor,
      });
      return;
    }

    // Backward-compatible offset pagination with cached unfiltered active count
    let total: number;
    if (!mine && !isFiltered) {
      const ck = "dealbay:classifieds:active_count";
      const cached = cache.get<number>(ck);
      if (cached !== null) {
        total = cached;
      } else {
        total = await prisma.classifiedAd.count({ where });
        cache.set(ck, total, 30);
      }
    } else {
      total = await prisma.classifiedAd.count({ where });
    }

    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const idRows = await prisma.classifiedAd.findMany({
      where,
      orderBy,
      skip,
      take: pageSize,
      select: { id: true },
    });
    const pageIds = idRows.map((r) => r.id);
    const hydrated = pageIds.length
      ? await prisma.classifiedAd.findMany({
          where: { id: { in: pageIds } },
          include: { category: true, owner: true },
        })
      : [];
    const map = new Map(hydrated.map((a) => [a.id.toString(), a]));
    const ordered = pageIds.map((id) => map.get(id.toString())).filter((x): x is NonNullable<typeof x> => Boolean(x));
    const nextCursor = page < totalPages && ordered.length ? buildNextCursor(ordered[ordered.length - 1], sort) : null;

    res.json({
      results: ordered.map((a) => serializeClassifiedAd(a, mask)),
      count: total,
      page,
      page_size: pageSize,
      total_pages: totalPages,
      has_more: page < totalPages,
      next_cursor: nextCursor,
    });
  } catch (err) {
    next(err);
  }
});

classifiedsRouter.post("/ads/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = createAdSchema.parse(req.body);
    const digits = parsed.seller_phone.replace(/\D/g, "");
    if (digits.length < 10) throw new HttpError(400, "Please provide a valid 10-digit Indian mobile number.");
    const phone = digits.slice(-10);

    const cat = await prisma.classifiedCategory.findUnique({ where: { id: BigInt(parsed.category) } });
    if (!cat) throw new HttpError(400, "Invalid category ID.");

    const baseSlug = slugify(parsed.title);
    let slug = baseSlug;
    let counter = 1;
    while (await prisma.classifiedAd.findUnique({ where: { slug }, select: { id: true } })) {
      counter += 1;
      slug = `${baseSlug}-${counter}`;
    }
    const city = parsed.city || parsed.location.split(",").pop()?.trim() || "India";
    const images = parsed.images.filter(Boolean).length > 0 ? parsed.images.filter(Boolean) : ["/images/placeholders/shopping.png"];
    const expiresAt = new Date(Date.now() + 30 * 86400_000);

    const ad = await prisma.classifiedAd.create({
      data: {
        owner_id: req.user!.id,
        category_id: cat.id,
        title: parsed.title,
        slug,
        description: parsed.description,
        price: parsed.price,
        is_negotiable: parsed.is_negotiable,
        condition: parsed.condition,
        location: parsed.location,
        city,
        state: parsed.state,
        seller_name: parsed.seller_name || req.user!.full_name,
        seller_phone: phone,
        seller_verified: req.user!.is_verified,
        seller_type: parsed.seller_type,
        images,
        status: "active",
        rejection_reason: "",
        is_featured: false,
        views_count: 0,
        expires_at: expiresAt,
      },
      include: { category: true, owner: true },
    });
    cache.delete("dealbay:classifieds:active_count");
    res.status(201).json(serializeClassifiedAd(ad, false));
  } catch (err) {
    next(err);
  }
});

classifiedsRouter.post("/ads/:key/contact/", requireAuth, contactLimiter, async (req: AuthenticatedRequest, res, next) => {
  try {
    const ad = await resolveAdByKey(String(req.params.key));
    if (!ad) throw new HttpError(404, "Classified listing not found.");
    const message = String(req.body?.message || `Hi ${ad.seller_name}, I'm interested in "${ad.title}".`).trim();

    if (ad.owner_id && ad.owner_id !== req.user!.id) {
      let conv = await prisma.conversation.findFirst({
        where: {
          module: "classifieds",
          context_type: "classified_ad",
          context_id: Number(ad.id),
          members: { some: { user_id: req.user!.id } },
        },
      });
      if (!conv) {
        conv = await prisma.conversation.create({
          data: {
            module: "classifieds",
            context_type: "classified_ad",
            context_id: Number(ad.id),
            title: ad.title.slice(0, 200),
            members: {
              create: [
                { user_id: req.user!.id, joined_at: new Date() },
                { user_id: ad.owner_id, joined_at: new Date() },
              ],
            },
          },
        });
      }
      await prisma.message.create({
        data: { conversation_id: conv.id, sender_id: req.user!.id, body: message, attachment_url: "", is_read: false },
      });
      await notifyUser(ad.owner_id, {
        category: "message",
        title: `New inquiry on "${ad.title}"`,
        message: message.slice(0, 140),
        link: `/dashboard/messages?conversation=${conv.id}`,
      });
    }

    res.json({
      detail: "Your message has been sent to the seller!",
      seller_phone: ad.seller_phone,
      seller_name: ad.seller_name,
    });
  } catch (err) {
    next(err);
  }
});

classifiedsRouter.post("/ads/:key/mark-sold/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const ad = await resolveAdByKey(String(req.params.key));
    if (!ad) throw new HttpError(404, "Classified listing not found.");
    if (ad.owner_id !== req.user!.id && !req.user!.is_superuser) {
      throw new HttpError(403, "Only the ad owner can mark it sold.");
    }
    const updated = await prisma.classifiedAd.update({
      where: { id: ad.id },
      data: { status: "sold" },
      include: { category: true, owner: true },
    });
    cache.delete("dealbay:classifieds:active_count");
    res.json(serializeClassifiedAd(updated, false));
  } catch (err) {
    next(err);
  }
});

classifiedsRouter.get("/ads/:key/", optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const ad = await resolveAdByKey(String(req.params.key));
    if (!ad) throw new HttpError(404, "Classified listing not found.");
    if (ad.status !== "active" && !(await canManageAd(req.user, ad.owner_id))) {
      throw new HttpError(404, "This classified listing is not publicly available.");
    }
    await prisma.classifiedAd.update({ where: { id: ad.id }, data: { views_count: { increment: 1 } } });
    const related = await prisma.classifiedAd.findMany({
      where: { status: "active", category_id: ad.category_id, id: { not: ad.id } },
      include: { category: true, owner: true },
      orderBy: [{ is_featured: "desc" }, { created_at: "desc" }],
      take: 4,
    });
    const mask = !req.user;
    res.json({
      ...serializeClassifiedAd({ ...ad, views_count: ad.views_count + 1 }, mask),
      related_ads: related.map((r) => serializeClassifiedAd(r, mask)),
    });
  } catch (err) {
    next(err);
  }
});

classifiedsRouter.patch("/ads/:key/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const ad = await resolveAdByKey(String(req.params.key));
    if (!ad) throw new HttpError(404, "Classified listing not found.");
    if (!(await canManageAd(req.user, ad.owner_id))) throw new HttpError(403, "Not authorized to edit this ad.");
    const b = req.body || {};
    const updated = await prisma.classifiedAd.update({
      where: { id: ad.id },
      data: {
        ...(b.title !== undefined ? { title: String(b.title).trim() } : {}),
        ...(b.description !== undefined ? { description: String(b.description).trim() } : {}),
        ...(b.price !== undefined ? { price: Number(b.price) } : {}),
        ...(b.is_negotiable !== undefined ? { is_negotiable: Boolean(b.is_negotiable) } : {}),
        ...(b.condition !== undefined ? { condition: String(b.condition) } : {}),
        ...(b.location !== undefined ? { location: String(b.location).trim() } : {}),
        ...(b.city !== undefined ? { city: String(b.city).trim() } : {}),
        ...(Array.isArray(b.images) ? { images: b.images.slice(0, 5) } : {}),
      },
      include: { category: true, owner: true },
    });
    res.json(serializeClassifiedAd(updated, false));
  } catch (err) {
    next(err);
  }
});

classifiedsRouter.delete("/ads/:key/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const ad = await resolveAdByKey(String(req.params.key));
    if (!ad) throw new HttpError(404, "Classified listing not found.");
    if (!(await canManageAd(req.user, ad.owner_id))) throw new HttpError(403, "Not authorized.");
    await prisma.classifiedAd.delete({ where: { id: ad.id } });
    cache.delete("dealbay:classifieds:active_count");
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

classifiedsRouter.get("/saved/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const rows = await prisma.savedClassifiedAd.findMany({
      where: { user_id: req.user!.id },
      include: { ad: { include: { category: true, owner: true } } },
    });
    res.json({
      saved_ids: rows.map((r) => Number(r.ad_id)),
      results: rows.map((r) => serializeClassifiedAd(r.ad, false)),
    });
  } catch (err) {
    next(err);
  }
});

classifiedsRouter.post("/saved/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const adId = Number(req.body?.ad_id);
    if (!Number.isFinite(adId) || adId <= 0) throw new HttpError(400, "ad_id is required.");
    const existing = await prisma.savedClassifiedAd.findUnique({
      where: { user_id_ad_id: { user_id: req.user!.id, ad_id: BigInt(adId) } },
    });
    let saved = false;
    if (existing) {
      await prisma.savedClassifiedAd.delete({ where: { id: existing.id } });
    } else {
      await prisma.savedClassifiedAd.create({ data: { user_id: req.user!.id, ad_id: BigInt(adId) } });
      saved = true;
    }
    const all = await prisma.savedClassifiedAd.findMany({ where: { user_id: req.user!.id }, select: { ad_id: true } });
    res.json({ saved, saved_ids: all.map((r) => Number(r.ad_id)) });
  } catch (err) {
    next(err);
  }
});
