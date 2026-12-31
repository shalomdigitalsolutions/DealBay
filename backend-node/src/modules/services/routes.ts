import crypto from "node:crypto";
import { Router } from "express";
import { prisma } from "../../config/prisma";
import { PUBLIC_STATUSES, upsertSubmission } from "../../lib/adminRbac";
import { notifyUser } from "../../lib/notify";
import { slugify } from "../../lib/serializers";
import { type AuthenticatedRequest, isAdminOrModerator, optionalAuth, requireAuth } from "../../middleware/auth";
import { HttpError } from "../../middleware/errorHandler";

const shortHex = () => crypto.randomBytes(3).toString("hex");

function serializeService(s: any) {
  return {
    id: Number(s.id),
    provider: Number(s.provider_id),
    provider_name: s.provider?.business_name ?? "",
    provider_verified: Boolean(s.provider?.is_verified),
    category: Number(s.category_id),
    category_name: s.category?.name ?? "",
    title: s.title,
    slug: s.slug,
    description: s.description,
    base_price: String(s.base_price),
    duration_minutes: s.duration_minutes,
    city: s.city,
    state: s.state,
    image_url: s.image_url,
    rating_avg: Number(s.rating_avg),
    review_count: s.review_count,
    status: s.status,
    rejection_reason: s.rejection_reason,
    created_at: s.created_at,
  };
}

export const servicesRouter = Router();

servicesRouter.get("/categories/", async (_req, res, next) => {
  try {
    res.json(await prisma.serviceCategory.findMany({ where: { is_active: true }, orderBy: { name: "asc" } }));
  } catch (err) {
    next(err);
  }
});

// Providers
servicesRouter.get("/providers/", optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const mine = req.query.mine === "1";
    const admin = req.user ? await isAdminOrModerator(req.user) : false;
    const where: any = mine && req.user ? { user_id: req.user.id } : admin ? {} : { status: { in: PUBLIC_STATUSES } };
    if (req.query.city) where.city = { contains: String(req.query.city) };
    if (req.query.search) {
      const q = String(req.query.search).trim();
      where.OR = [{ business_name: { contains: q } }, { bio: { contains: q } }];
    }
    const rows = await prisma.serviceProvider.findMany({
      where,
      include: { service_areas: true, availability_slots: true },
      orderBy: { created_at: "desc" },
    });
    res.json({ count: rows.length, results: rows });
  } catch (err) {
    next(err);
  }
});

servicesRouter.post("/providers/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const b = req.body || {};
    const name = String(b.business_name || "").trim();
    const existing = await prisma.serviceProvider.findFirst({ where: { user_id: req.user!.id } });
    if (!existing && !name) throw new HttpError(400, "business_name is required.");
    let provider;
    if (existing) {
      provider = await prisma.serviceProvider.update({
        where: { id: existing.id },
        data: {
          ...(b.business_name !== undefined ? { business_name: name } : {}),
          ...(b.bio !== undefined ? { bio: String(b.bio) } : {}),
          ...(b.city !== undefined ? { city: String(b.city) } : {}),
          ...(b.state !== undefined ? { state: String(b.state) } : {}),
          status: "pending_review",
          is_verified: false,
        },
      });
    } else {
      provider = await prisma.serviceProvider.create({
        data: {
          user_id: req.user!.id,
          business_name: name,
          slug: `${slugify(name).slice(0, 160)}-${shortHex()}`,
          bio: String(b.bio || ""),
          tagline: String(b.tagline || ""),
          document_url: String(b.document_url || ""),
          experience_years: Number(b.experience_years || 0),
          city: String(b.city || ""),
          state: String(b.state || ""),
          avatar_url: String(b.avatar_url || ""),
          rating_avg: 0,
          review_count: 0,
          is_verified: false,
          status: "pending_review",
          rejection_reason: "",
        },
      });
      const role = await prisma.role.upsert({
        where: { code: "service_provider" },
        update: {},
        create: { code: "service_provider", name: "Service Provider", description: "", requires_verification: true },
      });
      await prisma.userRole.upsert({
        where: { user_id_role_id: { user_id: req.user!.id, role_id: role.id } },
        update: {},
        create: { user_id: req.user!.id, role_id: role.id, status: "pending", notes: "" },
      });
    }
    await upsertSubmission({ userId: req.user!.id, module: "services", targetType: "service_provider", targetId: provider.id, titleSnapshot: `Provider: ${provider.business_name}`, status: "pending_review" });
    res.status(201).json(provider);
  } catch (err) {
    next(err);
  }
});

// Availability
servicesRouter.get("/availability/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const provider = await prisma.serviceProvider.findFirst({ where: { user_id: req.user!.id } });
    if (!provider) throw new HttpError(404, "Service provider profile not found.");
    res.json(await prisma.providerAvailability.findMany({ where: { provider_id: provider.id } }));
  } catch (err) {
    next(err);
  }
});

servicesRouter.post("/availability/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const provider = await prisma.serviceProvider.findFirst({ where: { user_id: req.user!.id } });
    if (!provider) throw new HttpError(404, "Service provider profile not found.");
    const b = req.body || {};
    const dayMap: Record<string, number> = { monday: 0, tuesday: 1, wednesday: 2, thursday: 3, friday: 4, saturday: 5, sunday: 6 };
    const dow = typeof b.day_of_week === "number" ? b.day_of_week : (dayMap[String(b.day_of_week || "monday").toLowerCase()] ?? 0);
    const toTime = (t: string) => new Date(`1970-01-01T${/^\d{2}:\d{2}$/.test(t) ? `${t}:00` : t}Z`);
    const slot = await prisma.providerAvailability.create({
      data: {
        provider_id: provider.id,
        day_of_week: dow,
        start_time: toTime(String(b.start_time || "09:00")),
        end_time: toTime(String(b.end_time || "18:00")),
        is_available: b.is_available !== false,
      },
    });
    res.status(201).json(slot);
  } catch (err) {
    next(err);
  }
});

// Service listings
servicesRouter.get("/listings/", optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const mine = req.query.mine === "1";
    const admin = req.user ? await isAdminOrModerator(req.user) : false;
    const where: any = mine && req.user ? { provider: { user_id: req.user.id } } : admin ? {} : { status: { in: PUBLIC_STATUSES } };
    if (req.query.category) where.category = { slug: String(req.query.category) };
    if (req.query.city) where.city = { contains: String(req.query.city) };
    if (req.query.max_price) where.base_price = { lte: Number(req.query.max_price) };
    if (req.query.min_rating) where.rating_avg = { gte: Number(req.query.min_rating) };
    if (req.query.search) {
      const q = String(req.query.search).trim();
      where.OR = [{ title: { contains: q } }, { description: { contains: q } }, { provider: { business_name: { contains: q } } }];
    }
    const rows = await prisma.service.findMany({ where, include: { provider: true, category: true }, orderBy: { created_at: "desc" } });
    res.json({ count: rows.length, results: rows.map(serializeService) });
  } catch (err) {
    next(err);
  }
});

servicesRouter.get("/listings/:id/", optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const key = String(req.params.id);
    const s = await prisma.service.findFirst({ where: /^\d+$/.test(key) ? { id: BigInt(key) } : { slug: key }, include: { provider: true, category: true } });
    if (!s) throw new HttpError(404, "Service not found.");
    res.json(serializeService(s));
  } catch (err) {
    next(err);
  }
});

servicesRouter.post("/listings/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const provider = await prisma.serviceProvider.findFirst({ where: { user_id: req.user!.id } });
    if (!provider) throw new HttpError(400, "Please register as a Service Provider first.");
    if (!PUBLIC_STATUSES.includes(provider.status)) throw new HttpError(400, "Your Service Provider profile is pending admin verification.");
    const b = req.body || {};
    const title = String(b.title || "").trim();
    if (!title || !b.category) throw new HttpError(400, "title and category are required.");
    const statusVal = b.submit_for_approval !== false ? "pending_review" : "draft";
    const service = await prisma.service.create({
      data: {
        provider_id: provider.id,
        category_id: BigInt(String(b.category)),
        title,
        slug: `${slugify(title).slice(0, 180)}-${shortHex()}`,
        description: String(b.description || ""),
        base_price: Number(b.base_price || 0),
        duration_minutes: Number(b.duration_minutes || 60),
        city: String(b.city || provider.city),
        state: String(b.state || provider.state),
        image_url: String(b.image_url || ""),
        rating_avg: 0,
        review_count: 0,
        status: statusVal,
        rejection_reason: "",
      },
      include: { provider: true, category: true },
    });
    await upsertSubmission({ userId: req.user!.id, module: "services", targetType: "service", targetId: service.id, titleSnapshot: service.title, status: statusVal });
    res.status(201).json(serializeService(service));
  } catch (err) {
    next(err);
  }
});

// Bookings
servicesRouter.get("/bookings/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const role = String(req.query.role || "customer");
    const where = role === "provider" ? { provider: { user_id: req.user!.id } } : { customer_id: req.user!.id };
    const rows = await prisma.serviceBooking.findMany({
      where,
      include: { service: true, customer: { select: { full_name: true } }, provider: true },
      orderBy: { created_at: "desc" },
    });
    res.json({
      count: rows.length,
      results: rows.map((bk) => ({
        id: Number(bk.id),
        booking_number: bk.booking_number,
        service: Number(bk.service_id),
        service_title: bk.service.title,
        customer: Number(bk.customer_id),
        customer_name: bk.customer.full_name,
        provider: Number(bk.provider_id),
        provider_name: bk.provider.business_name,
        booking_date: bk.booking_date.toISOString().slice(0, 10),
        time_slot: bk.time_slot,
        city: bk.city,
        service_address: bk.service_address,
        address: bk.service_address,
        notes: bk.notes,
        quoted_price: String(bk.quoted_price),
        payment_status: bk.payment_status,
        status: bk.status,
        created_at: bk.created_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

servicesRouter.post("/bookings/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const b = req.body || {};
    const service = await prisma.service.findFirst({ where: { id: BigInt(String(b.service)), status: { in: PUBLIC_STATUSES } }, include: { provider: true } });
    if (!service) throw new HttpError(404, "Service not found.");
    if (service.provider.user_id === req.user!.id) throw new HttpError(400, "You cannot book your own service.");
    const bk = await prisma.serviceBooking.create({
      data: {
        booking_number: `BK-${crypto.randomBytes(5).toString("hex").toUpperCase()}`,
        service_id: service.id,
        customer_id: req.user!.id,
        provider_id: service.provider_id,
        booking_date: b.booking_date ? new Date(b.booking_date) : new Date(),
        time_slot: String(b.time_slot || "10:00 AM"),
        service_address: String(b.service_address || b.address || ""),
        city: String(b.city || service.city),
        notes: String(b.notes || ""),
        quoted_price: service.base_price,
        payment_status: "pending",
        status: "pending",
      },
    });
    await notifyUser(service.provider.user_id, {
      category: "services",
      title: `New Booking Request: ${service.title}`,
      message: `${req.user!.full_name} requested a booking on ${bk.booking_date.toISOString().slice(0, 10)} (${bk.time_slot}).`,
      link: "/dashboard/bookings",
    }).catch(() => {});
    res.status(201).json({ ...bk, id: Number(bk.id), quoted_price: String(bk.quoted_price) });
  } catch (err) {
    next(err);
  }
});

servicesRouter.post("/bookings/:pk/action/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const pk = BigInt(String(req.params.pk));
    const action = String(req.body?.action || "");
    const bk = await prisma.serviceBooking.findUnique({ where: { id: pk }, include: { provider: true, service: true } });
    if (!bk) throw new HttpError(404, "Booking not found.");

    if (action === "cancel") {
      if (bk.customer_id !== req.user!.id) throw new HttpError(403, "Only the customer can cancel this booking.");
      if (bk.status === "completed" || bk.status === "cancelled") throw new HttpError(400, "This booking cannot be cancelled.");
      const updated = await prisma.serviceBooking.update({ where: { id: pk }, data: { status: "cancelled" } });
      res.json(updated);
      return;
    }
    const statusMap: Record<string, string> = { accept: "accepted", reject: "rejected", in_progress: "in_progress", complete: "completed" };
    if (statusMap[action]) {
      if (bk.provider.user_id !== req.user!.id) throw new HttpError(403, "Only the service provider can update this booking.");
      const nextStatus = statusMap[action];
      const updated = await prisma.serviceBooking.update({ where: { id: pk }, data: { status: nextStatus } });
      await notifyUser(bk.customer_id, {
        category: "services",
        title: `Booking ${nextStatus.replace(/_/g, " ")}`,
        message: `Your booking ${bk.booking_number} for ${bk.service.title} is now ${nextStatus}.`,
        link: "/dashboard/bookings",
      }).catch(() => {});
      res.json(updated);
      return;
    }
    throw new HttpError(400, "Invalid booking action.");
  } catch (err) {
    next(err);
  }
});

// Reviews
servicesRouter.get("/listings/:serviceId/reviews/", async (req, res, next) => {
  try {
    const rows = await prisma.serviceReview.findMany({
      where: { service_id: BigInt(String(req.params.serviceId)) },
      include: { user: { select: { full_name: true } } },
      orderBy: { created_at: "desc" },
    });
    res.json({ count: rows.length, results: rows.map((r) => ({ ...r, id: Number(r.id), user_name: r.user.full_name })) });
  } catch (err) {
    next(err);
  }
});

servicesRouter.post("/listings/:serviceId/reviews/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const serviceId = BigInt(String(req.params.serviceId));
    const service = await prisma.service.findUnique({ where: { id: serviceId } });
    if (!service) throw new HttpError(404, "Service not found.");
    const bookingId = BigInt(String(req.body?.booking));
    const bk = await prisma.serviceBooking.findFirst({
      where: { id: bookingId, customer_id: req.user!.id, service_id: serviceId, status: { in: ["accepted", "completed"] } },
    });
    if (!bk) throw new HttpError(404, "Eligible booking not found.");
    const dup = await prisma.serviceReview.findFirst({ where: { booking_id: bk.id } });
    if (dup) throw new HttpError(400, "You have already reviewed this booking.");
    const review = await prisma.serviceReview.create({
      data: {
        service_id: serviceId,
        provider_id: service.provider_id,
        booking_id: bk.id,
        user_id: req.user!.id,
        rating: Math.min(5, Math.max(1, Number(req.body?.rating || 5))),
        comment: String(req.body?.comment || ""),
      },
    });
    const agg = await prisma.serviceReview.aggregate({ where: { service_id: serviceId }, _avg: { rating: true }, _count: { id: true } });
    await prisma.service.update({ where: { id: serviceId }, data: { rating_avg: Number((agg._avg.rating ?? 0).toFixed(2)), review_count: agg._count.id } });
    const pAgg = await prisma.serviceReview.aggregate({ where: { provider_id: service.provider_id }, _avg: { rating: true }, _count: { id: true } });
    await prisma.serviceProvider.update({ where: { id: service.provider_id }, data: { rating_avg: Number((pAgg._avg.rating ?? 0).toFixed(2)), review_count: pAgg._count.id } });
    res.status(201).json(review);
  } catch (err) {
    next(err);
  }
});
