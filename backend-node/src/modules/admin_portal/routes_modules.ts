import { Router } from "express";
import { prisma } from "../../config/prisma";
import { logAdminActivity, maskPhone, requireModuleAccess, requireModulePerm } from "../../lib/adminRbac";
import { cache } from "../../lib/cache";
import { type AuthenticatedRequest, requireAuth } from "../../middleware/auth";
import { HttpError } from "../../middleware/errorHandler";

function slugifySimple(name: string): string {
  return name.toLowerCase().trim().replace(/&/g, "and").replace(/[^a-z0-9\s-]/g, "").replace(/[\s_-]+/g, "-");
}

async function getModuleReports(moduleCode: string) {
  const mods = moduleCode === "training" ? ["training", "education"] : [moduleCode];
  const rows = await prisma.report.findMany({
    where: { module: { in: mods } },
    include: { reporter: { select: { full_name: true } } },
    orderBy: { created_at: "desc" },
    take: 50,
  });
  return rows.map((r) => ({
    id: Number(r.id),
    reporter: r.reporter.full_name,
    target_type: r.target_type,
    target_id: Number(r.target_id),
    reason: r.reason,
    details: r.details,
    status: r.status,
    created_at: r.created_at.toISOString(),
  }));
}

function statusPatchForAction(action: string, note: string, opts: { hasVerified?: boolean; hasReason?: boolean; hasPublishedAt?: boolean; hasIsActive?: boolean }) {
  const data: Record<string, unknown> = {};
  if (action === "approve") {
    data.status = "published";
    if (opts.hasVerified) data.is_verified = true;
    if (opts.hasReason) data.rejection_reason = "";
    if (opts.hasPublishedAt) data.published_at = new Date();
  } else if (action === "reject") {
    data.status = "rejected";
    if (opts.hasReason) data.rejection_reason = note || "Rejected by module administrator";
  } else if (action === "verify") {
    if (opts.hasVerified) data.is_verified = true;
    data.status = "approved";
  } else if (action === "suspend" || action === "pause") {
    data.status = "paused";
    if (opts.hasIsActive) data.is_active = false;
  } else {
    throw new HttpError(400, `Unsupported action: ${action}`);
  }
  return data;
}

export const adminModulesRouter = Router();

// ==================== 1. SHOPPING MARKETPLACE ADMIN ====================
adminModulesRouter.get("/shopping/", requireAuth, requireModuleAccess("shopping"), async (req, res, next) => {
  try {
    const tab = String(req.query.tab || "overview");
    const search = String(req.query.search || "").trim();
    const [totalProducts, pendingProducts, publishedProducts, totalSellers, totalOrders, totalReviews, revAgg, openReports] = await Promise.all([
      prisma.product.count(),
      prisma.product.count({ where: { status: { in: ["pending_review", "under_review"] } } }),
      prisma.product.count({ where: { status: { in: ["approved", "published"] } } }),
      prisma.sellerProfile.count(),
      prisma.order.count(),
      prisma.productReview.count(),
      prisma.payment.aggregate({ where: { module: "shopping", status: "paid" }, _sum: { amount: true } }),
      prisma.report.count({ where: { module: "shopping", status: "open" } }),
    ]);
    const stats = {
      total_products: totalProducts,
      pending_products: pendingProducts,
      published_products: publishedProducts,
      total_sellers: totalSellers,
      total_orders: totalOrders,
      total_reviews: totalReviews,
      revenue_inr: String(revAgg._sum.amount ?? 0),
      open_reports: openReports,
    };

    if (tab === "products") {
      const rows = await prisma.product.findMany({
        where: search
          ? { OR: [{ title: { contains: search } }, { brand: { contains: search } }, { seller: { store_name: { contains: search } } }] }
          : {},
        include: { seller: { select: { store_name: true } }, category: { select: { name: true } } },
        take: 100,
        orderBy: { created_at: "desc" },
      });
      res.json({
        stats,
        rows: rows.map((p) => ({
          id: Number(p.id),
          title: p.title,
          subtitle: `${p.category.name} • ${p.seller.store_name}`,
          price: String(p.price),
          meta: `Stock: ${p.stock_quantity} • ${p.city}`,
          status: p.status,
          created_at: p.created_at.toISOString(),
        })),
      });
      return;
    }
    if (tab === "sellers") {
      const rows = await prisma.sellerProfile.findMany({
        where: search ? { OR: [{ store_name: { contains: search } }, { city: { contains: search } }, { user: { email: { contains: search } } }] } : {},
        include: { user: { select: { full_name: true, email: true } } },
        take: 100,
      });
      res.json({
        stats,
        rows: rows.map((s) => ({
          id: Number(s.id),
          title: s.store_name,
          subtitle: `${s.user.full_name} (${s.user.email})`,
          meta: `${s.city}, ${s.state} • Verified: ${s.is_verified ? "Yes" : "No"}`,
          status: s.status,
          is_verified: s.is_verified,
          created_at: s.created_at.toISOString(),
        })),
      });
      return;
    }
    if (tab === "categories") {
      const cats = await prisma.productCategory.findMany({ orderBy: { sort_order: "asc" } });
      res.json({
        stats,
        rows: cats.map((c) => ({ id: Number(c.id), title: c.name, subtitle: c.slug, meta: `Order: ${c.sort_order}`, status: c.is_active ? "active" : "paused" })),
      });
      return;
    }
    if (tab === "orders") {
      const orders = await prisma.order.findMany({ include: { user: { select: { full_name: true } } }, orderBy: { created_at: "desc" }, take: 100 });
      res.json({
        stats,
        rows: orders.map((o) => ({
          id: Number(o.id),
          title: o.order_number,
          subtitle: o.user.full_name,
          price: String(o.total_amount),
          meta: `Payment: ${o.payment_status}`,
          status: o.status,
          created_at: o.created_at.toISOString(),
        })),
      });
      return;
    }
    if (tab === "reviews") {
      const revs = await prisma.productReview.findMany({
        include: { user: { select: { full_name: true } }, product: { select: { title: true } } },
        orderBy: { created_at: "desc" },
        take: 100,
      });
      res.json({
        stats,
        rows: revs.map((r) => ({
          id: Number(r.id),
          title: r.title || `${r.rating}★ Review`,
          subtitle: `${r.user.full_name} on ${r.product.title}`,
          meta: r.comment.slice(0, 100),
          status: "published",
          created_at: r.created_at.toISOString(),
        })),
      });
      return;
    }
    if (tab === "reports") {
      res.json({ stats, rows: await getModuleReports("shopping") });
      return;
    }
    res.json({ stats, rows: [] });
  } catch (err) {
    next(err);
  }
});

adminModulesRouter.post("/shopping/", requireAuth, requireModuleAccess("shopping"), async (req: AuthenticatedRequest, res, next) => {
  try {
    const entity = String(req.body?.entity || "product");
    const action = String(req.body?.action || "");
    const pk = req.body?.id ? BigInt(String(req.body.id)) : 0n;
    const note = String(req.body?.note || "");

    if (entity === "product") {
      const obj = await prisma.product.findUnique({ where: { id: pk } });
      if (!obj) throw new HttpError(404, "Product not found.");
      if (action === "delete") {
        await requireModulePerm(req.user!.id, "shopping", "delete");
        await prisma.product.delete({ where: { id: pk } });
        await logAdminActivity({ actorId: req.user!.id, action: "product_deleted", moduleCode: "shopping", targetType: "product", targetId: pk, description: `Removed product: ${obj.title}`, req });
        res.json({ detail: `Product '${obj.title}' removed.` });
        return;
      }
      await requireModulePerm(req.user!.id, "shopping", action === "reject" ? "reject" : "approve");
      await prisma.product.update({ where: { id: pk }, data: statusPatchForAction(action, note, { hasReason: true, hasPublishedAt: true }) });
      await logAdminActivity({ actorId: req.user!.id, action: `product_${action}`, moduleCode: "shopping", targetType: "product", targetId: pk, description: `${action} product: ${obj.title}`, req });
      res.json({ detail: `Product ${action} completed.` });
      return;
    }
    if (entity === "seller") {
      await requireModulePerm(req.user!.id, "shopping", "manage_users");
      const obj = await prisma.sellerProfile.findUnique({ where: { id: pk } });
      if (!obj) throw new HttpError(404, "Seller not found.");
      await prisma.sellerProfile.update({ where: { id: pk }, data: statusPatchForAction(action, note, { hasVerified: true }) });
      await logAdminActivity({ actorId: req.user!.id, action: `seller_${action}`, moduleCode: "shopping", targetType: "seller", targetId: pk, description: `${action} seller: ${obj.store_name}`, req });
      res.json({ detail: `Seller ${action} completed.` });
      return;
    }
    if (entity === "category" && action === "create") {
      await requireModulePerm(req.user!.id, "shopping", "manage_categories");
      const name = String(req.body?.name || "").trim();
      if (!name) throw new HttpError(400, "Category name is required.");
      const cat = await prisma.productCategory.create({ data: { name, slug: slugifySimple(name), icon: "", image_url: "", is_active: true, sort_order: 0 } });
      await logAdminActivity({ actorId: req.user!.id, action: "category_created", moduleCode: "shopping", targetType: "category", targetId: cat.id, description: `Added shopping category: ${name}`, req });
      res.json({ detail: `Category '${name}' created.` });
      return;
    }
    if (entity === "order" && ["confirmed", "shipped", "delivered", "cancelled", "refunded"].includes(action)) {
      await requireModulePerm(req.user!.id, "shopping", "manage_payments");
      const o = await prisma.order.update({
        where: { id: pk },
        data: { status: action, ...(action === "refunded" ? { payment_status: "refunded" } : {}) },
      });
      await logAdminActivity({ actorId: req.user!.id, action: `order_${action}`, moduleCode: "shopping", targetType: "order", targetId: o.id, description: `Order ${o.order_number} marked ${action}`, req });
      res.json({ detail: `Order marked ${action}.` });
      return;
    }
    if (entity === "review" && action === "delete") {
      await requireModulePerm(req.user!.id, "shopping", "delete");
      await prisma.productReview.delete({ where: { id: pk } });
      await logAdminActivity({ actorId: req.user!.id, action: "review_deleted", moduleCode: "shopping", targetType: "review", targetId: pk, description: `Removed review #${pk}`, req });
      res.json({ detail: "Review removed." });
      return;
    }
    if (entity === "report" && action === "resolve") {
      await requireModulePerm(req.user!.id, "shopping", "manage_reports");
      const r = await prisma.report.update({ where: { id: pk }, data: { status: "action_taken", resolution_note: note || "Resolved by Shopping Admin", resolved_by_id: req.user!.id } });
      await logAdminActivity({ actorId: req.user!.id, action: "report_resolved", moduleCode: "shopping", targetType: "report", targetId: r.id, description: `Resolved shopping report #${r.id}`, req });
      res.json({ detail: "Report resolved." });
      return;
    }
    throw new HttpError(400, "Unsupported shopping admin action.");
  } catch (err) {
    next(err);
  }
});

// ==================== 2. CLASSIFIEDS MARKETPLACE ADMIN ====================
adminModulesRouter.get("/classifieds/", requireAuth, requireModuleAccess("classifieds"), async (req, res, next) => {
  try {
    const tab = String(req.query.tab || "overview");
    const search = String(req.query.search || "").trim();
    const [totalAds, activeAds, pendingAds, rejectedAds, expiredAds, soldAds, totalCats, distinctPhones, openReports] = await Promise.all([
      prisma.classifiedAd.count(),
      prisma.classifiedAd.count({ where: { status: "active" } }),
      prisma.classifiedAd.count({ where: { status: "pending_review" } }),
      prisma.classifiedAd.count({ where: { status: "rejected" } }),
      prisma.classifiedAd.count({ where: { status: "expired" } }),
      prisma.classifiedAd.count({ where: { status: "sold" } }),
      prisma.classifiedCategory.count(),
      prisma.classifiedAd.findMany({ distinct: ["seller_phone"], select: { seller_phone: true } }),
      prisma.report.count({ where: { module: "classifieds", status: "open" } }),
    ]);
    const stats = {
      total_ads: totalAds,
      active_ads: activeAds,
      pending_ads: pendingAds,
      rejected_ads: rejectedAds,
      expired_ads: expiredAds,
      sold_ads: soldAds,
      total_categories: totalCats,
      total_sellers: distinctPhones.length,
      open_reports: openReports,
    };

    if (tab === "ads") {
      const ads = await prisma.classifiedAd.findMany({
        where: search ? { OR: [{ title: { contains: search } }, { location: { contains: search } }, { seller_name: { contains: search } }] } : {},
        include: { category: { select: { name: true } } },
        orderBy: { created_at: "desc" },
        take: 100,
      });
      res.json({
        stats,
        rows: ads.map((a) => ({
          id: Number(a.id),
          title: a.title,
          subtitle: `${a.category.name} • ${a.seller_name} (${a.location})`,
          price: String(a.price),
          meta: `Condition: ${a.condition} • Views: ${a.views_count}`,
          status: a.status,
          created_at: a.created_at.toISOString(),
        })),
      });
      return;
    }
    if (tab === "categories") {
      const cats = await prisma.classifiedCategory.findMany({
        include: { _count: { select: { ads: true } } },
        orderBy: { sort_order: "asc" },
      });
      res.json({
        stats,
        rows: cats.map((c) => ({
          id: Number(c.id),
          title: c.name,
          subtitle: c.slug,
          meta: `${c._count.ads} ads`,
          status: c.is_active ? "active" : "paused",
        })),
      });
      return;
    }
    if (tab === "sellers") {
      const ads = await prisma.classifiedAd.findMany({ orderBy: { created_at: "desc" } });
      const counts = new Map<string, number>();
      ads.forEach((a) => counts.set(a.seller_phone, (counts.get(a.seller_phone) || 0) + 1));
      const seen = new Map<string, Record<string, unknown>>();
      for (const a of ads) {
        if (!seen.has(a.seller_phone)) {
          seen.set(a.seller_phone, {
            id: Number(a.id),
            title: a.seller_name,
            subtitle: `${a.city} • +91 ${a.seller_phone}`,
            meta: `${counts.get(a.seller_phone) || 1} ads posted`,
            status: a.seller_verified ? "verified" : "active",
          });
        }
      }
      res.json({ stats, rows: Array.from(seen.values()) });
      return;
    }
    if (tab === "reports") {
      res.json({ stats, rows: await getModuleReports("classifieds") });
      return;
    }
    res.json({ stats, rows: [] });
  } catch (err) {
    next(err);
  }
});

adminModulesRouter.post("/classifieds/", requireAuth, requireModuleAccess("classifieds"), async (req: AuthenticatedRequest, res, next) => {
  try {
    const entity = String(req.body?.entity || "ad");
    const action = String(req.body?.action || "");
    const pk = req.body?.id ? BigInt(String(req.body.id)) : 0n;
    const note = String(req.body?.note || "");

    if (entity === "ad") {
      const ad = await prisma.classifiedAd.findUnique({ where: { id: pk } });
      if (!ad) throw new HttpError(404, "Classified ad not found.");
      if (action === "approve") {
        await requireModulePerm(req.user!.id, "classifieds", "approve");
        await prisma.classifiedAd.update({ where: { id: pk }, data: { status: "active", rejection_reason: "" } });
      } else if (action === "reject") {
        await requireModulePerm(req.user!.id, "classifieds", "reject");
        await prisma.classifiedAd.update({ where: { id: pk }, data: { status: "rejected", rejection_reason: note || "Rejected by Classifieds Admin" } });
      } else if (action === "spam") {
        await requireModulePerm(req.user!.id, "classifieds", "reject");
        await prisma.classifiedAd.update({ where: { id: pk }, data: { status: "pending_review", rejection_reason: note || "Flagged as suspicious/spam" } });
      } else if (action === "expire") {
        await requireModulePerm(req.user!.id, "classifieds", "edit");
        await prisma.classifiedAd.update({ where: { id: pk }, data: { status: "expired" } });
      } else if (action === "sold") {
        await requireModulePerm(req.user!.id, "classifieds", "edit");
        await prisma.classifiedAd.update({ where: { id: pk }, data: { status: "sold" } });
      } else if (action === "delete") {
        await requireModulePerm(req.user!.id, "classifieds", "delete");
        await prisma.classifiedAd.delete({ where: { id: pk } });
        cache.delete("dealbay:classifieds:active_count");
        await logAdminActivity({ actorId: req.user!.id, action: "classified_deleted", moduleCode: "classifieds", targetType: "classified_ad", targetId: pk, description: `Deleted classified: ${ad.title}`, req });
        res.json({ detail: `Classified '${ad.title}' deleted.` });
        return;
      } else {
        throw new HttpError(400, `Unsupported ad action: ${action}`);
      }
      cache.delete("dealbay:classifieds:active_count");
      await logAdminActivity({ actorId: req.user!.id, action: `classified_${action}`, moduleCode: "classifieds", targetType: "classified_ad", targetId: pk, description: `${action} ad: ${ad.title} ${note}`.trim(), req });
      res.json({ detail: `Classified ad updated (${action}).` });
      return;
    }
    if (entity === "category" && action === "create") {
      await requireModulePerm(req.user!.id, "classifieds", "manage_categories");
      const name = String(req.body?.name || "").trim();
      if (!name) throw new HttpError(400, "Category name is required.");
      const cat = await prisma.classifiedCategory.create({ data: { name, slug: slugifySimple(name), icon: "package", description: "", is_active: true, sort_order: 0 } });
      cache.delete("dealbay:classifieds:categories");
      await logAdminActivity({ actorId: req.user!.id, action: "category_created", moduleCode: "classifieds", targetType: "category", targetId: cat.id, description: `Created classifieds category: ${name}`, req });
      res.json({ detail: `Category '${name}' created.` });
      return;
    }
    if (entity === "report" && action === "resolve") {
      await requireModulePerm(req.user!.id, "classifieds", "manage_reports");
      const r = await prisma.report.update({ where: { id: pk }, data: { status: "action_taken", resolution_note: note || "Resolved by Classifieds Admin", resolved_by_id: req.user!.id } });
      await logAdminActivity({ actorId: req.user!.id, action: "report_resolved", moduleCode: "classifieds", targetType: "report", targetId: r.id, description: `Resolved classifieds report #${r.id}`, req });
      res.json({ detail: "Report resolved." });
      return;
    }
    throw new HttpError(400, "Unsupported classifieds admin action.");
  } catch (err) {
    next(err);
  }
});

// ==================== 3. B2B MARKETPLACE ADMIN ====================
adminModulesRouter.get("/b2b/", requireAuth, requireModuleAccess("b2b"), async (req, res, next) => {
  try {
    const tab = String(req.query.tab || "overview");
    const search = String(req.query.search || "").trim();
    const [totalBiz, verifiedBiz, pendingBiz, totalProducts, totalEnquiries, openReports] = await Promise.all([
      prisma.businessProfile.count(),
      prisma.businessProfile.count({ where: { is_verified: true } }),
      prisma.businessProfile.count({ where: { status: "pending_review" } }),
      prisma.b2BListing.count(),
      prisma.b2BEnquiry.count(),
      prisma.report.count({ where: { module: "b2b", status: "open" } }),
    ]);
    const stats = {
      total_businesses: totalBiz,
      verified_businesses: verifiedBiz,
      pending_businesses: pendingBiz,
      total_products: totalProducts,
      total_enquiries: totalEnquiries,
      open_reports: openReports,
    };

    if (tab === "businesses") {
      const rows = await prisma.businessProfile.findMany({
        where: search ? { OR: [{ company_name: { contains: search } }, { city: { contains: search } }, { industry: { contains: search } }] } : {},
        take: 100,
      });
      res.json({
        stats,
        rows: rows.map((b) => ({
          id: Number(b.id),
          title: b.company_name,
          subtitle: `${b.business_type} • ${b.industry} (${b.city})`,
          meta: `GST: ${b.gst_number || "Pending"} • Verified: ${b.is_verified ? "Yes" : "No"}`,
          status: b.status,
          is_verified: b.is_verified,
          created_at: b.created_at.toISOString(),
        })),
      });
      return;
    }
    if (tab === "listings") {
      const rows = await prisma.b2BListing.findMany({
        where: search ? { OR: [{ title: { contains: search } }, { business: { company_name: { contains: search } } }] } : {},
        include: { business: { select: { company_name: true } }, category: { select: { name: true } } },
        take: 100,
      });
      res.json({
        stats,
        rows: rows.map((l) => ({
          id: Number(l.id),
          title: l.title,
          subtitle: `${l.business.company_name} • ${l.category.name}`,
          price: `${l.price_min}–${l.price_max}`,
          meta: `MOQ: ${l.min_order_quantity} ${l.unit_label}`,
          status: l.status,
          created_at: l.created_at.toISOString(),
        })),
      });
      return;
    }
    if (tab === "enquiries") {
      const rows = await prisma.b2BEnquiry.findMany({
        include: { buyer: { select: { full_name: true } }, business: { select: { company_name: true } } },
        orderBy: { created_at: "desc" },
        take: 100,
      });
      res.json({
        stats,
        rows: rows.map((e) => ({
          id: Number(e.id),
          title: e.subject || `Enquiry #${e.id}`,
          subtitle: `${e.buyer.full_name} → ${e.business.company_name}`,
          meta: `Qty: ${e.quantity}`,
          status: e.status,
          created_at: e.created_at.toISOString(),
        })),
      });
      return;
    }
    if (tab === "reports") {
      res.json({ stats, rows: await getModuleReports("b2b") });
      return;
    }
    res.json({ stats, rows: [] });
  } catch (err) {
    next(err);
  }
});

adminModulesRouter.post("/b2b/", requireAuth, requireModuleAccess("b2b"), async (req: AuthenticatedRequest, res, next) => {
  try {
    const entity = String(req.body?.entity || "business");
    const action = String(req.body?.action || "");
    const pk = req.body?.id ? BigInt(String(req.body.id)) : 0n;
    const note = String(req.body?.note || "");
    if (entity === "business") {
      await requireModulePerm(req.user!.id, "b2b", action === "reject" ? "reject" : "approve");
      const obj = await prisma.businessProfile.findUnique({ where: { id: pk } });
      if (!obj) throw new HttpError(404, "Business not found.");
      await prisma.businessProfile.update({ where: { id: pk }, data: statusPatchForAction(action, note, { hasVerified: true }) });
      await logAdminActivity({ actorId: req.user!.id, action: `b2b_business_${action}`, moduleCode: "b2b", targetType: "business", targetId: pk, description: `${action} business: ${obj.company_name}`, req });
      res.json({ detail: `Business ${action} completed.` });
      return;
    }
    if (entity === "listing") {
      const obj = await prisma.b2BListing.findUnique({ where: { id: pk } });
      if (!obj) throw new HttpError(404, "Listing not found.");
      if (action === "delete") {
        await requireModulePerm(req.user!.id, "b2b", "delete");
        await prisma.b2BListing.delete({ where: { id: pk } });
        await logAdminActivity({ actorId: req.user!.id, action: "b2b_listing_deleted", moduleCode: "b2b", targetType: "b2b_listing", targetId: pk, description: `Deleted B2B listing: ${obj.title}`, req });
        res.json({ detail: "Listing deleted." });
        return;
      }
      await requireModulePerm(req.user!.id, "b2b", action === "reject" ? "reject" : "approve");
      await prisma.b2BListing.update({ where: { id: pk }, data: statusPatchForAction(action, note, { hasReason: true }) });
      await logAdminActivity({ actorId: req.user!.id, action: `b2b_listing_${action}`, moduleCode: "b2b", targetType: "b2b_listing", targetId: pk, description: `${action} B2B listing: ${obj.title}`, req });
      res.json({ detail: `Listing ${action} completed.` });
      return;
    }
    throw new HttpError(400, "Unsupported B2B admin action.");
  } catch (err) {
    next(err);
  }
});

// ==================== 4. JOBS & RECRUITMENT ADMIN ====================
adminModulesRouter.get("/jobs/", requireAuth, requireModuleAccess("jobs"), async (req, res, next) => {
  try {
    const tab = String(req.query.tab || "overview");
    const search = String(req.query.search || "").trim();
    const [totalJobs, pendingJobs, totalCompanies, totalApps, totalCats, openReports] = await Promise.all([
      prisma.job.count(),
      prisma.job.count({ where: { status: "pending_review" } }),
      prisma.employerProfile.count(),
      prisma.jobApplication.count(),
      prisma.jobCategory.count(),
      prisma.report.count({ where: { module: "jobs", status: "open" } }),
    ]);
    const stats = {
      total_jobs: totalJobs,
      pending_jobs: pendingJobs,
      total_companies: totalCompanies,
      total_applications: totalApps,
      total_categories: totalCats,
      open_reports: openReports,
    };

    if (tab === "jobs") {
      const rows = await prisma.job.findMany({
        where: search ? { OR: [{ title: { contains: search } }, { city: { contains: search } }, { employer: { company_name: { contains: search } } }] } : {},
        include: { employer: { select: { company_name: true } } },
        take: 100,
      });
      res.json({
        stats,
        rows: rows.map((j) => ({
          id: Number(j.id),
          title: j.title,
          subtitle: `${j.employer.company_name} • ${j.city}`,
          price: `${Math.floor(j.salary_min_inr / 100000)}–${Math.floor(j.salary_max_inr / 100000)} LPA`,
          meta: `${j.employment_type} • ${j.openings} openings`,
          status: j.status,
          created_at: j.created_at.toISOString(),
        })),
      });
      return;
    }
    if (tab === "companies") {
      const rows = await prisma.employerProfile.findMany({ take: 100 });
      res.json({
        stats,
        rows: rows.map((e) => ({
          id: Number(e.id),
          title: e.company_name,
          subtitle: `${e.industry} • ${e.city}`,
          meta: `Verified: ${e.is_verified ? "Yes" : "No"}`,
          status: e.status,
          is_verified: e.is_verified,
          created_at: e.created_at.toISOString(),
        })),
      });
      return;
    }
    if (tab === "applications") {
      const rows = await prisma.jobApplication.findMany({
        include: { applicant: { select: { full_name: true, email: true } }, job: { select: { title: true } } },
        orderBy: { created_at: "desc" },
        take: 100,
      });
      res.json({
        stats,
        rows: rows.map((a) => ({
          id: Number(a.id),
          title: a.applicant.full_name,
          subtitle: `Applied for ${a.job.title}`,
          meta: a.applicant.email,
          status: a.status,
          created_at: a.created_at.toISOString(),
        })),
      });
      return;
    }
    if (tab === "categories") {
      const cats = await prisma.jobCategory.findMany({ include: { _count: { select: { jobs: true } } } });
      res.json({
        stats,
        rows: cats.map((c) => ({ id: Number(c.id), title: c.name, subtitle: c.slug, meta: `${c._count.jobs} jobs`, status: c.is_active ? "active" : "paused" })),
      });
      return;
    }
    if (tab === "reports") {
      res.json({ stats, rows: await getModuleReports("jobs") });
      return;
    }
    res.json({ stats, rows: [] });
  } catch (err) {
    next(err);
  }
});

adminModulesRouter.post("/jobs/", requireAuth, requireModuleAccess("jobs"), async (req: AuthenticatedRequest, res, next) => {
  try {
    const entity = String(req.body?.entity || "job");
    const action = String(req.body?.action || "");
    const pk = req.body?.id ? BigInt(String(req.body.id)) : 0n;
    const note = String(req.body?.note || "");
    if (entity === "job") {
      const obj = await prisma.job.findUnique({ where: { id: pk } });
      if (!obj) throw new HttpError(404, "Job not found.");
      if (action === "delete") {
        await requireModulePerm(req.user!.id, "jobs", "delete");
        await prisma.job.delete({ where: { id: pk } });
        await logAdminActivity({ actorId: req.user!.id, action: "job_deleted", moduleCode: "jobs", targetType: "job", targetId: pk, description: `Deleted job: ${obj.title}`, req });
        res.json({ detail: "Job deleted." });
        return;
      }
      await requireModulePerm(req.user!.id, "jobs", action === "reject" ? "reject" : "approve");
      await prisma.job.update({ where: { id: pk }, data: statusPatchForAction(action, note, { hasReason: true, hasIsActive: true }) });
      await logAdminActivity({ actorId: req.user!.id, action: `job_${action}`, moduleCode: "jobs", targetType: "job", targetId: pk, description: `${action} job: ${obj.title}`, req });
      res.json({ detail: `Job ${action} completed.` });
      return;
    }
    if (entity === "company") {
      await requireModulePerm(req.user!.id, "jobs", "manage_users");
      const obj = await prisma.employerProfile.findUnique({ where: { id: pk } });
      if (!obj) throw new HttpError(404, "Company not found.");
      await prisma.employerProfile.update({ where: { id: pk }, data: statusPatchForAction(action, note, { hasVerified: true }) });
      await logAdminActivity({ actorId: req.user!.id, action: `company_${action}`, moduleCode: "jobs", targetType: "employer", targetId: pk, description: `${action} company: ${obj.company_name}`, req });
      res.json({ detail: `Company ${action} completed.` });
      return;
    }
    if (entity === "category" && action === "create") {
      await requireModulePerm(req.user!.id, "jobs", "manage_categories");
      const name = String(req.body?.name || "").trim();
      if (!name) throw new HttpError(400, "Category name is required.");
      const cat = await prisma.jobCategory.create({ data: { name, slug: slugifySimple(name), icon: "", is_active: true } });
      await logAdminActivity({ actorId: req.user!.id, action: "category_created", moduleCode: "jobs", targetType: "category", targetId: cat.id, description: `Created job category: ${name}`, req });
      res.json({ detail: `Category '${name}' created.` });
      return;
    }
    throw new HttpError(400, "Unsupported Jobs admin action.");
  } catch (err) {
    next(err);
  }
});

// ==================== 5. MATRIMONY ADMIN (PRIVACY-SAFE) ====================
adminModulesRouter.get("/matrimony/", requireAuth, requireModuleAccess("matrimony"), async (req, res, next) => {
  try {
    const tab = String(req.query.tab || "overview");
    const search = String(req.query.search || "").trim();
    const [totalProfiles, verifiedProfiles, pendingProfiles, activePlans, openReports] = await Promise.all([
      prisma.matrimonyProfile.count(),
      prisma.matrimonyProfile.count({ where: { is_verified: true } }),
      prisma.matrimonyProfile.count({ where: { status: "pending_review" } }),
      prisma.subscriptionPlan.count({ where: { module: "matrimony", is_active: true } }),
      prisma.report.count({ where: { module: "matrimony", status: "open" } }),
    ]);
    const stats = {
      total_profiles: totalProfiles,
      verified_profiles: verifiedProfiles,
      pending_profiles: pendingProfiles,
      active_plans: activePlans,
      open_reports: openReports,
    };

    if (tab === "profiles") {
      const rows = await prisma.matrimonyProfile.findMany({
        where: search ? { OR: [{ display_name: { contains: search } }, { profile_code: { contains: search } }, { city: { contains: search } }] } : {},
        take: 100,
      });
      res.json({
        stats,
        rows: rows.map((p) => ({
          id: Number(p.id),
          title: `${p.display_name} (${p.profile_code})`,
          subtitle: `${p.occupation} • ${p.city}, ${p.state}`,
          meta: `Phone: ${maskPhone(p.contact_phone)} (privacy-masked) • Verified: ${p.is_verified ? "Yes" : "No"}`,
          status: p.status,
          is_verified: p.is_verified,
          created_at: p.created_at.toISOString(),
        })),
      });
      return;
    }
    if (tab === "plans") {
      const plans = await prisma.subscriptionPlan.findMany({ where: { module: "matrimony" } });
      res.json({
        stats,
        rows: plans.map((pl) => ({
          id: Number(pl.id),
          title: pl.name,
          subtitle: `${pl.billing_cycle} billing`,
          price: String(pl.price_inr),
          meta: Array.isArray(pl.features) ? pl.features.slice(0, 3).join(", ") : "",
          status: pl.is_active ? "active" : "paused",
        })),
      });
      return;
    }
    if (tab === "reports") {
      res.json({ stats, rows: await getModuleReports("matrimony") });
      return;
    }
    res.json({ stats, rows: [] });
  } catch (err) {
    next(err);
  }
});

adminModulesRouter.post("/matrimony/", requireAuth, requireModuleAccess("matrimony"), async (req: AuthenticatedRequest, res, next) => {
  try {
    const entity = String(req.body?.entity || "profile");
    const action = String(req.body?.action || "");
    const pk = req.body?.id ? BigInt(String(req.body.id)) : 0n;
    const note = String(req.body?.note || "");
    if (entity === "profile") {
      await requireModulePerm(req.user!.id, "matrimony", action === "reject" ? "reject" : "approve");
      const obj = await prisma.matrimonyProfile.findUnique({ where: { id: pk } });
      if (!obj) throw new HttpError(404, "Profile not found.");
      await prisma.matrimonyProfile.update({ where: { id: pk }, data: statusPatchForAction(action, note, { hasVerified: true }) });
      await logAdminActivity({ actorId: req.user!.id, action: `matrimony_${action}`, moduleCode: "matrimony", targetType: "matrimony_profile", targetId: pk, description: `${action} profile ${obj.profile_code}`, req });
      res.json({ detail: `Profile ${action} completed.` });
      return;
    }
    if (entity === "plan" && action === "create") {
      await requireModulePerm(req.user!.id, "matrimony", "manage_payments");
      const name = String(req.body?.name || "").trim();
      const pl = await prisma.subscriptionPlan.create({
        data: {
          name,
          code: `mat_${slugifySimple(name).replace(/-/g, "_")}`,
          module: "matrimony",
          price_inr: Number(req.body?.price_inr || 999),
          billing_cycle: "quarterly",
          features: ["Verified badge", "Priority matches", "Direct contact unlock"] as never,
          max_listings: 1,
          is_active: true,
        },
      });
      await logAdminActivity({ actorId: req.user!.id, action: "plan_created", moduleCode: "matrimony", targetType: "subscription", targetId: pl.id, description: `Created matrimony plan: ${name}`, req });
      res.json({ detail: `Plan '${name}' created.` });
      return;
    }
    throw new HttpError(400, "Unsupported Matrimony admin action.");
  } catch (err) {
    next(err);
  }
});

// ==================== 6. LOCAL SERVICES ADMIN ====================
adminModulesRouter.get("/services/", requireAuth, requireModuleAccess("services"), async (req, res, next) => {
  try {
    const tab = String(req.query.tab || "overview");
    const search = String(req.query.search || "").trim();
    const [totalProviders, verifiedProviders, totalServices, pendingServices, totalBookings, avgAgg, openReports] = await Promise.all([
      prisma.serviceProvider.count(),
      prisma.serviceProvider.count({ where: { is_verified: true } }),
      prisma.service.count(),
      prisma.service.count({ where: { status: "pending_review" } }),
      prisma.serviceBooking.count(),
      prisma.service.aggregate({ _avg: { rating_avg: true } }),
      prisma.report.count({ where: { module: "services", status: "open" } }),
    ]);
    const stats = {
      total_providers: totalProviders,
      verified_providers: verifiedProviders,
      total_services: totalServices,
      pending_services: pendingServices,
      total_bookings: totalBookings,
      avg_rating: Number(avgAgg._avg.rating_avg ?? 0).toFixed(1),
      open_reports: openReports,
    };

    if (tab === "providers") {
      const rows = await prisma.serviceProvider.findMany({ take: 100 });
      res.json({
        stats,
        rows: rows.map((p) => ({
          id: Number(p.id),
          title: p.business_name,
          subtitle: `${p.city}, ${p.state}`,
          meta: `Verified: ${p.is_verified ? "Yes" : "No"} • Experience: ${p.experience_years} yrs`,
          status: p.status,
          is_verified: p.is_verified,
          created_at: p.created_at.toISOString(),
        })),
      });
      return;
    }
    if (tab === "listings") {
      const rows = await prisma.service.findMany({
        where: search ? { OR: [{ title: { contains: search } }, { city: { contains: search } }] } : {},
        include: { provider: { select: { business_name: true } }, category: { select: { name: true } } },
        take: 100,
      });
      res.json({
        stats,
        rows: rows.map((s) => ({
          id: Number(s.id),
          title: s.title,
          subtitle: `${s.provider.business_name} • ${s.category.name}`,
          price: String(s.base_price),
          meta: `Rating: ${s.rating_avg}★ • ${s.city}`,
          status: s.status,
          created_at: s.created_at.toISOString(),
        })),
      });
      return;
    }
    if (tab === "bookings") {
      const rows = await prisma.serviceBooking.findMany({
        include: { customer: { select: { full_name: true } }, service: { select: { title: true } } },
        orderBy: { created_at: "desc" },
        take: 100,
      });
      res.json({
        stats,
        rows: rows.map((b) => ({
          id: Number(b.id),
          title: b.service.title,
          subtitle: `${b.customer.full_name} • ${b.booking_date.toISOString().slice(0, 10)}`,
          meta: `${b.time_slot} • ${b.city}`,
          status: b.status,
          created_at: b.created_at.toISOString(),
        })),
      });
      return;
    }
    if (tab === "categories") {
      const cats = await prisma.serviceCategory.findMany({ include: { _count: { select: { services: true } } } });
      res.json({
        stats,
        rows: cats.map((c) => ({ id: Number(c.id), title: c.name, subtitle: c.slug, meta: `${c._count.services} services`, status: c.is_active ? "active" : "paused" })),
      });
      return;
    }
    if (tab === "reports") {
      res.json({ stats, rows: await getModuleReports("services") });
      return;
    }
    res.json({ stats, rows: [] });
  } catch (err) {
    next(err);
  }
});

adminModulesRouter.post("/services/", requireAuth, requireModuleAccess("services"), async (req: AuthenticatedRequest, res, next) => {
  try {
    const entity = String(req.body?.entity || "service");
    const action = String(req.body?.action || "");
    const pk = req.body?.id ? BigInt(String(req.body.id)) : 0n;
    const note = String(req.body?.note || "");
    if (entity === "provider") {
      await requireModulePerm(req.user!.id, "services", "manage_users");
      const obj = await prisma.serviceProvider.findUnique({ where: { id: pk } });
      if (!obj) throw new HttpError(404, "Provider not found.");
      await prisma.serviceProvider.update({ where: { id: pk }, data: statusPatchForAction(action, note, { hasVerified: true }) });
      await logAdminActivity({ actorId: req.user!.id, action: `provider_${action}`, moduleCode: "services", targetType: "service_provider", targetId: pk, description: `${action} provider: ${obj.business_name}`, req });
      res.json({ detail: `Provider ${action} completed.` });
      return;
    }
    if (entity === "service") {
      const obj = await prisma.service.findUnique({ where: { id: pk } });
      if (!obj) throw new HttpError(404, "Service not found.");
      if (action === "delete") {
        await requireModulePerm(req.user!.id, "services", "delete");
        await prisma.service.delete({ where: { id: pk } });
        await logAdminActivity({ actorId: req.user!.id, action: "service_deleted", moduleCode: "services", targetType: "service", targetId: pk, description: `Deleted service: ${obj.title}`, req });
        res.json({ detail: "Service deleted." });
        return;
      }
      await requireModulePerm(req.user!.id, "services", action === "reject" ? "reject" : "approve");
      await prisma.service.update({ where: { id: pk }, data: statusPatchForAction(action, note, { hasReason: true }) });
      await logAdminActivity({ actorId: req.user!.id, action: `service_${action}`, moduleCode: "services", targetType: "service", targetId: pk, description: `${action} service: ${obj.title}`, req });
      res.json({ detail: `Service ${action} completed.` });
      return;
    }
    if (entity === "category" && action === "create") {
      await requireModulePerm(req.user!.id, "services", "manage_categories");
      const name = String(req.body?.name || "").trim();
      if (!name) throw new HttpError(400, "Category name is required.");
      const cat = await prisma.serviceCategory.create({ data: { name, slug: slugifySimple(name), icon: "", image_url: "", is_active: true } });
      await logAdminActivity({ actorId: req.user!.id, action: "category_created", moduleCode: "services", targetType: "category", targetId: cat.id, description: `Created service category: ${name}`, req });
      res.json({ detail: `Category '${name}' created.` });
      return;
    }
    throw new HttpError(400, "Unsupported Services admin action.");
  } catch (err) {
    next(err);
  }
});

// ==================== 7. DIGITAL SKILLS & TRAINING ADMIN ====================
adminModulesRouter.get("/training/", requireAuth, requireModuleAccess("training"), async (req, res, next) => {
  try {
    const tab = String(req.query.tab || "overview");
    const search = String(req.query.search || "").trim();
    const [totalCourses, pendingCourses, totalInstructors, totalEnrollments, completedEnrollments, openReports] = await Promise.all([
      prisma.course.count(),
      prisma.course.count({ where: { status: "pending_review" } }),
      prisma.instructorProfile.count(),
      prisma.enrollment.count(),
      prisma.enrollment.count({ where: { progress_percent: { gte: 100 } } }),
      prisma.report.count({ where: { module: "education", status: "open" } }),
    ]);
    const stats = {
      total_courses: totalCourses,
      pending_courses: pendingCourses,
      total_instructors: totalInstructors,
      total_enrollments: totalEnrollments,
      completed_enrollments: completedEnrollments,
      open_reports: openReports,
    };

    if (tab === "courses") {
      const rows = await prisma.course.findMany({
        where: search ? { OR: [{ title: { contains: search } }, { instructor: { display_name: { contains: search } } }] } : {},
        include: { instructor: { select: { display_name: true } }, category: { select: { name: true } } },
        take: 100,
      });
      res.json({
        stats,
        rows: rows.map((c) => ({
          id: Number(c.id),
          title: c.title,
          subtitle: `${c.instructor.display_name} • ${c.category.name}`,
          price: String(c.price),
          meta: `${c.level} • ${c.duration_hours} hrs • Certificate: ${c.has_certificate ? "Yes" : "No"}`,
          status: c.status,
          created_at: c.created_at.toISOString(),
        })),
      });
      return;
    }
    if (tab === "instructors") {
      const rows = await prisma.instructorProfile.findMany({ take: 100 });
      res.json({
        stats,
        rows: rows.map((i) => ({
          id: Number(i.id),
          title: i.display_name,
          subtitle: i.headline,
          meta: `Verified: ${i.is_verified ? "Yes" : "No"}`,
          status: i.status,
          is_verified: i.is_verified,
          created_at: i.created_at.toISOString(),
        })),
      });
      return;
    }
    if (tab === "enrollments") {
      const rows = await prisma.enrollment.findMany({
        include: { student: { select: { full_name: true } }, course: { select: { title: true } } },
        orderBy: { created_at: "desc" },
        take: 100,
      });
      res.json({
        stats,
        rows: rows.map((e) => ({
          id: Number(e.id),
          title: e.student.full_name,
          subtitle: e.course.title,
          meta: `Progress: ${e.progress_percent}%`,
          status: e.progress_percent >= 100 ? "completed" : "active",
          created_at: e.created_at.toISOString(),
        })),
      });
      return;
    }
    if (tab === "reports") {
      res.json({ stats, rows: await getModuleReports("education") });
      return;
    }
    res.json({ stats, rows: [] });
  } catch (err) {
    next(err);
  }
});

adminModulesRouter.post("/training/", requireAuth, requireModuleAccess("training"), async (req: AuthenticatedRequest, res, next) => {
  try {
    const entity = String(req.body?.entity || "course");
    const action = String(req.body?.action || "");
    const pk = req.body?.id ? BigInt(String(req.body.id)) : 0n;
    const note = String(req.body?.note || "");
    if (entity === "course") {
      const obj = await prisma.course.findUnique({ where: { id: pk } });
      if (!obj) throw new HttpError(404, "Course not found.");
      if (action === "delete") {
        await requireModulePerm(req.user!.id, "training", "delete");
        await prisma.course.delete({ where: { id: pk } });
        await logAdminActivity({ actorId: req.user!.id, action: "course_deleted", moduleCode: "training", targetType: "course", targetId: pk, description: `Deleted course: ${obj.title}`, req });
        res.json({ detail: "Course deleted." });
        return;
      }
      await requireModulePerm(req.user!.id, "training", action === "reject" ? "reject" : "approve");
      await prisma.course.update({ where: { id: pk }, data: statusPatchForAction(action, note, { hasReason: true }) });
      await logAdminActivity({ actorId: req.user!.id, action: `course_${action}`, moduleCode: "training", targetType: "course", targetId: pk, description: `${action} course: ${obj.title}`, req });
      res.json({ detail: `Course ${action} completed.` });
      return;
    }
    if (entity === "instructor") {
      await requireModulePerm(req.user!.id, "training", "manage_users");
      const obj = await prisma.instructorProfile.findUnique({ where: { id: pk } });
      if (!obj) throw new HttpError(404, "Instructor not found.");
      await prisma.instructorProfile.update({ where: { id: pk }, data: statusPatchForAction(action, note, { hasVerified: true }) });
      await logAdminActivity({ actorId: req.user!.id, action: `instructor_${action}`, moduleCode: "training", targetType: "instructor", targetId: pk, description: `${action} instructor: ${obj.display_name}`, req });
      res.json({ detail: `Instructor ${action} completed.` });
      return;
    }
    throw new HttpError(400, "Unsupported Training admin action.");
  } catch (err) {
    next(err);
  }
});
