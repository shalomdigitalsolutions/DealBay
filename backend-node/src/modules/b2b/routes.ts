import crypto from "node:crypto";
import { Router } from "express";
import { prisma } from "../../config/prisma";
import { PUBLIC_STATUSES, upsertSubmission } from "../../lib/adminRbac";
import { notifyUser } from "../../lib/notify";
import { slugify } from "../../lib/serializers";
import { type AuthenticatedRequest, isAdminOrModerator, optionalAuth, requireAuth } from "../../middleware/auth";
import { HttpError } from "../../middleware/errorHandler";

function shortHex(n = 6) {
  return crypto.randomBytes(Math.ceil(n / 2)).toString("hex").slice(0, n);
}

function serializeBiz(b: any) {
  return {
    id: Number(b.id),
    user: Number(b.user_id),
    company_name: b.company_name,
    slug: b.slug,
    business_type: b.business_type,
    industry: b.industry,
    description: b.description,
    logo_url: b.logo_url,
    gst_number: b.gst_number,
    year_established: b.year_established,
    employee_count: b.employee_count,
    city: b.city,
    state: b.state,
    website: b.website,
    contact_email: b.contact_email,
    contact_phone: b.contact_phone,
    is_verified: b.is_verified,
    status: b.status,
    created_at: b.created_at,
  };
}

function serializeB2BListing(l: any) {
  const imgs = Array.isArray(l.images) ? l.images : [];
  return {
    id: Number(l.id),
    business: Number(l.business_id),
    business_name: l.business?.company_name ?? "",
    business_verified: Boolean(l.business?.is_verified),
    business_type: l.business?.business_type ?? "",
    category: Number(l.category_id),
    category_name: l.category?.name ?? "",
    title: l.title,
    slug: l.slug,
    description: l.description,
    min_order_quantity: l.min_order_quantity,
    unit_label: l.unit_label,
    price_min: String(l.price_min),
    price_max: String(l.price_max),
    supply_capacity: l.supply_capacity,
    city: l.city,
    state: l.state,
    status: l.status,
    rejection_reason: l.rejection_reason,
    images: imgs.map((i: any) => ({ id: Number(i.id), image_url: i.image_url, is_primary: i.is_primary })),
    primary_image: imgs.find((i: any) => i.is_primary)?.image_url ?? imgs[0]?.image_url ?? "",
    created_at: l.created_at,
  };
}

export const b2bRouter = Router();

b2bRouter.get("/categories/", async (_req, res, next) => {
  try {
    const cats = await prisma.b2BCategory.findMany({ where: { is_active: true }, orderBy: { name: "asc" } });
    res.json(cats);
  } catch (err) {
    next(err);
  }
});

// Businesses CRUD
b2bRouter.get("/businesses/", optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const mine = req.query.mine === "1";
    const admin = req.user ? await isAdminOrModerator(req.user) : false;
    const where: any = {};
    if (mine && req.user) where.user_id = req.user.id;
    else if (!admin) where.status = { in: PUBLIC_STATUSES };

    if (req.query.business_type) where.business_type = String(req.query.business_type);
    if (req.query.industry) where.industry = { contains: String(req.query.industry) };
    if (req.query.city) where.city = { contains: String(req.query.city) };
    if (req.query.search) {
      const q = String(req.query.search).trim();
      where.OR = [{ company_name: { contains: q } }, { industry: { contains: q } }, { description: { contains: q } }];
    }
    const rows = await prisma.businessProfile.findMany({ where, orderBy: { created_at: "desc" } });
    res.json({ count: rows.length, results: rows.map(serializeBiz) });
  } catch (err) {
    next(err);
  }
});

b2bRouter.get("/businesses/:id/", optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const key = String(req.params.id);
    const biz = await prisma.businessProfile.findFirst({ where: /^\d+$/.test(key) ? { id: BigInt(key) } : { slug: key } });
    if (!biz) throw new HttpError(404, "Business profile not found.");
    res.json(serializeBiz(biz));
  } catch (err) {
    next(err);
  }
});

b2bRouter.post("/businesses/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const b = req.body || {};
    const companyName = String(b.company_name || "").trim();
    const existing = await prisma.businessProfile.findFirst({ where: { user_id: req.user!.id } });
    if (!existing && !companyName) throw new HttpError(400, "company_name is required.");

    let biz;
    if (existing) {
      biz = await prisma.businessProfile.update({
        where: { id: existing.id },
        data: {
          ...(b.company_name !== undefined ? { company_name: companyName } : {}),
          ...(b.business_type !== undefined ? { business_type: String(b.business_type) } : {}),
          ...(b.industry !== undefined ? { industry: String(b.industry) } : {}),
          ...(b.description !== undefined ? { description: String(b.description) } : {}),
          ...(b.logo_url !== undefined ? { logo_url: String(b.logo_url) } : {}),
          ...(b.gst_number !== undefined ? { gst_number: String(b.gst_number) } : {}),
          ...(b.city !== undefined ? { city: String(b.city) } : {}),
          ...(b.state !== undefined ? { state: String(b.state) } : {}),
          ...(b.website !== undefined || b.website_url !== undefined ? { website_url: String(b.website_url || b.website || "") } : {}),
          status: "pending_review",
          is_verified: false,
        },
      });
    } else {
      biz = await prisma.businessProfile.create({
        data: {
          user_id: req.user!.id,
          company_name: companyName,
          slug: `${slugify(companyName).slice(0, 160)}-${shortHex()}`,
          business_type: String(b.business_type || "wholesaler"),
          industry: String(b.industry || "General"),
          description: String(b.description || ""),
          logo_url: String(b.logo_url || ""),
          gst_number: String(b.gst_number || ""),
          established_year: b.established_year || b.year_established ? Number(b.established_year || b.year_established) : null,
          city: String(b.city || ""),
          state: String(b.state || ""),
          pincode: String(b.pincode || ""),
          website_url: String(b.website_url || b.website || ""),
          document_url: String(b.document_url || ""),
          status: "pending_review",
          is_verified: false,
          rejection_reason: "",
        },
      });
      const role = await prisma.role.upsert({
        where: { code: "supplier" },
        update: {},
        create: { code: "supplier", name: "Supplier / Manufacturer", description: "", requires_verification: true },
      });
      await prisma.userRole.upsert({
        where: { user_id_role_id: { user_id: req.user!.id, role_id: role.id } },
        update: {},
        create: { user_id: req.user!.id, role_id: role.id, status: "pending", notes: "" },
      });
    }

    await upsertSubmission({
      userId: req.user!.id,
      module: "b2b",
      targetType: "business_profile",
      targetId: biz.id,
      titleSnapshot: `B2B: ${biz.company_name}`,
      status: "pending_review",
    });
    res.status(201).json(serializeBiz(biz));
  } catch (err) {
    next(err);
  }
});

// Listings CRUD
b2bRouter.get("/listings/", optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const mine = req.query.mine === "1";
    const admin = req.user ? await isAdminOrModerator(req.user) : false;
    const where: any = {};
    if (mine && req.user) where.business = { user_id: req.user.id };
    else if (!admin) where.status = { in: PUBLIC_STATUSES };

    if (req.query.category) where.category = { slug: String(req.query.category) };
    if (req.query.city) where.city = { contains: String(req.query.city) };
    if (req.query.max_moq) where.min_order_quantity = { lte: Number(req.query.max_moq) };
    if (req.query.industry) where.business = { ...(where.business || {}), industry: { contains: String(req.query.industry) } };
    if (req.query.search) {
      const q = String(req.query.search).trim();
      where.OR = [{ title: { contains: q } }, { description: { contains: q } }, { business: { company_name: { contains: q } } }];
    }
    const rows = await prisma.b2BListing.findMany({
      where,
      include: { business: true, category: true, images: true },
      orderBy: { created_at: "desc" },
    });
    res.json({ count: rows.length, results: rows.map(serializeB2BListing) });
  } catch (err) {
    next(err);
  }
});

b2bRouter.get("/listings/:id/", optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const key = String(req.params.id);
    const l = await prisma.b2BListing.findFirst({
      where: /^\d+$/.test(key) ? { id: BigInt(key) } : { slug: key },
      include: { business: true, category: true, images: true },
    });
    if (!l) throw new HttpError(404, "B2B listing not found.");
    res.json(serializeB2BListing(l));
  } catch (err) {
    next(err);
  }
});

b2bRouter.post("/listings/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const biz = await prisma.businessProfile.findFirst({ where: { user_id: req.user!.id } });
    if (!biz) throw new HttpError(400, "Please register your Business Profile before adding wholesale listings.");
    if (!PUBLIC_STATUSES.includes(biz.status)) throw new HttpError(400, "Your Business Profile is pending verification.");

    const b = req.body || {};
    const title = String(b.title || "").trim();
    if (!title || !b.category) throw new HttpError(400, "title and category are required.");
    const submitFlag = b.submit_for_approval !== false;
    const statusVal = submitFlag ? "pending_review" : "draft";

    const listing = await prisma.b2BListing.create({
      data: {
        business_id: biz.id,
        category_id: BigInt(String(b.category)),
        title,
        slug: `${slugify(title).slice(0, 180)}-${shortHex()}`,
        description: String(b.description || ""),
        min_order_quantity: Number(b.min_order_quantity || 10),
        unit_label: String(b.unit_label || "units"),
        price_min: Number(b.price_min || 0),
        price_max: Number(b.price_max || b.price_min || 0),
        lead_time_days: Number(b.lead_time_days || 7),
        city: String(b.city || biz.city),
        state: String(b.state || biz.state),
        status: statusVal,
        rejection_reason: "",
      },
      include: { business: true, category: true, images: true },
    });
    if (Array.isArray(b.image_urls)) {
      for (let i = 0; i < b.image_urls.length; i++) {
        await prisma.b2BListingImage.create({ data: { listing_id: listing.id, image_url: String(b.image_urls[i]), is_primary: i === 0 } });
      }
    }
    await upsertSubmission({ userId: req.user!.id, module: "b2b", targetType: "b2b_listing", targetId: listing.id, titleSnapshot: listing.title, status: statusVal });
    const fresh = await prisma.b2BListing.findUnique({ where: { id: listing.id }, include: { business: true, category: true, images: true } });
    res.status(201).json(serializeB2BListing(fresh));
  } catch (err) {
    next(err);
  }
});

b2bRouter.patch("/listings/:id/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const id = BigInt(String(req.params.id));
    const existing = await prisma.b2BListing.findUnique({ where: { id }, include: { business: true } });
    if (!existing) throw new HttpError(404, "B2B listing not found.");
    const admin = await isAdminOrModerator(req.user!);
    if (existing.business.user_id !== req.user!.id && !admin) throw new HttpError(403, "Not authorized to edit this B2B listing.");
    const b = req.body || {};
    const needReview = b.submit_for_approval === true || PUBLIC_STATUSES.includes(existing.status);
    const updated = await prisma.b2BListing.update({
      where: { id },
      data: {
        ...(b.title !== undefined ? { title: String(b.title).trim() } : {}),
        ...(b.description !== undefined ? { description: String(b.description) } : {}),
        ...(b.min_order_quantity !== undefined ? { min_order_quantity: Number(b.min_order_quantity) } : {}),
        ...(b.price_min !== undefined ? { price_min: Number(b.price_min) } : {}),
        ...(b.price_max !== undefined ? { price_max: Number(b.price_max) } : {}),
        ...(needReview ? { status: "pending_review" } : {}),
      },
      include: { business: true, category: true, images: true },
    });
    if (needReview) {
      await upsertSubmission({ userId: existing.business.user_id, module: "b2b", targetType: "b2b_listing", targetId: updated.id, titleSnapshot: updated.title, status: "pending_review" });
    }
    res.json(serializeB2BListing(updated));
  } catch (err) {
    next(err);
  }
});

// Enquiries
b2bRouter.get("/enquiries/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const role = String(req.query.role || "buyer");
    const where = role === "supplier"
      ? { business: { user_id: req.user!.id } }
      : { OR: [{ buyer_id: req.user!.id }, { business: { user_id: req.user!.id } }] };
    const rows = await prisma.b2BEnquiry.findMany({
      where,
      include: { buyer: { select: { full_name: true, email: true } }, business: { select: { company_name: true } }, listing: { select: { title: true } } },
      orderBy: { created_at: "desc" },
    });
    res.json({
      count: rows.length,
      results: rows.map((e) => ({
        id: Number(e.id),
        buyer: Number(e.buyer_id),
        buyer_name: e.buyer.full_name,
        business: Number(e.business_id),
        business_name: e.business.company_name,
        listing: e.listing_id ? Number(e.listing_id) : null,
        listing_title: e.listing?.title ?? "",
        subject: e.subject,
        message: e.message,
        quantity: e.quantity,
        status: e.status,
        supplier_reply: e.supplier_reply,
        created_at: e.created_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

b2bRouter.post("/enquiries/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const b = req.body || {};
    const businessId = BigInt(String(b.business));
    const biz = await prisma.businessProfile.findUnique({ where: { id: businessId } });
    if (!biz) throw new HttpError(404, "Business not found.");
    const e = await prisma.b2BEnquiry.create({
      data: {
        buyer_id: req.user!.id,
        business_id: biz.id,
        listing_id: b.listing ? BigInt(String(b.listing)) : null,
        subject: String(b.subject || "Wholesale Enquiry"),
        message: String(b.message || ""),
        quantity: b.quantity ? Number(b.quantity) : null,
        status: "new",
        supplier_reply: "",
      },
    });
    await notifyUser(biz.user_id, {
      category: "b2b",
      title: `New B2B Enquiry: ${e.subject}`,
      message: `${req.user!.full_name} sent an enquiry for ${biz.company_name}.`,
      link: "/dashboard/enquiries",
    }).catch(() => {});
    res.status(201).json({ ...e, id: Number(e.id) });
  } catch (err) {
    next(err);
  }
});

b2bRouter.post("/enquiries/:pk/reply/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const pk = BigInt(String(req.params.pk));
    const reply = String(req.body?.reply || "").trim();
    if (!reply) throw new HttpError(400, "Reply message is required.");
    const enq = await prisma.b2BEnquiry.findFirst({ where: { id: pk, business: { user_id: req.user!.id } }, include: { business: true } });
    if (!enq) throw new HttpError(404, "Enquiry not found.");
    const updated = await prisma.b2BEnquiry.update({ where: { id: pk }, data: { supplier_reply: reply, status: "replied" } });
    await notifyUser(enq.buyer_id, {
      category: "b2b",
      title: `Supplier Replied: ${enq.business.company_name}`,
      message: reply.slice(0, 160),
      link: "/dashboard/enquiries",
    }).catch(() => {});
    res.json({ ...updated, id: Number(updated.id) });
  } catch (err) {
    next(err);
  }
});

// Quotations / RFQ
b2bRouter.get("/quotations/requests/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const rows = await prisma.quotationRequest.findMany({
      where: { OR: [{ buyer_id: req.user!.id }, { listing: { business: { user_id: req.user!.id } } }] },
      include: { buyer: { select: { full_name: true } }, listing: { include: { business: true } }, quotations: { include: { supplier: true } } },
      orderBy: { created_at: "desc" },
    });
    res.json({
      count: rows.length,
      results: rows.map((r) => ({
        id: Number(r.id),
        buyer: Number(r.buyer_id),
        buyer_name: r.buyer.full_name,
        listing: Number(r.listing_id),
        listing_title: r.listing.title,
        quantity: r.quantity,
        target_price: r.target_price ? String(r.target_price) : null,
        delivery_city: r.delivery_city,
        requirements: r.requirements,
        status: r.status,
        quotations: r.quotations.map((q) => ({
          id: Number(q.id),
          supplier_name: q.supplier.company_name,
          unit_price: String(q.unit_price),
          total_price: String(q.total_price),
          delivery_timeline: q.delivery_timeline,
          terms: q.terms,
          status: q.status,
        })),
        created_at: r.created_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

b2bRouter.post("/quotations/requests/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const b = req.body || {};
    const listing = await prisma.b2BListing.findUnique({ where: { id: BigInt(String(b.listing)) }, include: { business: true } });
    if (!listing) throw new HttpError(404, "B2B listing not found.");
    const rfq = await prisma.quotationRequest.create({
      data: {
        buyer_id: req.user!.id,
        listing_id: listing.id,
        quantity: Number(b.quantity || listing.min_order_quantity),
        target_price: b.target_price ? Number(b.target_price) : null,
        delivery_city: String(b.delivery_city || ""),
        requirements: String(b.requirements || ""),
        status: "open",
      },
    });
    await notifyUser(listing.business.user_id, {
      category: "b2b",
      title: `Quotation Requested: ${listing.title}`,
      message: `Quantity: ${rfq.quantity} ${listing.unit_label} for ${rfq.delivery_city}`,
      link: "/dashboard/enquiries",
    }).catch(() => {});
    res.status(201).json({ ...rfq, id: Number(rfq.id) });
  } catch (err) {
    next(err);
  }
});

b2bRouter.post("/quotations/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const b = req.body || {};
    const rfq = await prisma.quotationRequest.findUnique({ where: { id: BigInt(String(b.request_id)) }, include: { listing: true } });
    if (!rfq) throw new HttpError(404, "Quotation request not found.");
    const supplier = await prisma.businessProfile.findFirst({ where: { user_id: req.user!.id } });
    if (!supplier) throw new HttpError(404, "Supplier profile not found.");
    if (rfq.listing.business_id !== supplier.id) throw new HttpError(403, "Only the supplier owning the requested listing can submit a quotation.");
    const unitPrice = Number(b.unit_price || 0);
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) throw new HttpError(400, "unit_price must be greater than zero.");
    const totalPrice = unitPrice * rfq.quantity;
    const q = await prisma.quotation.create({
      data: {
        request_id: rfq.id,
        supplier_id: supplier.id,
        unit_price: unitPrice,
        total_price: totalPrice,
        delivery_timeline: String(b.delivery_timeline || "7-10 business days"),
        terms: String(b.terms || ""),
        status: "sent",
      },
    });
    await prisma.quotationRequest.update({ where: { id: rfq.id }, data: { status: "quoted" } });
    await notifyUser(rfq.buyer_id, {
      category: "b2b",
      title: `New Quotation Received from ${supplier.company_name}`,
      message: `Quoted ₹${unitPrice}/${rfq.listing.unit_label} (Total ₹${totalPrice}).`,
      link: "/dashboard/enquiries",
    }).catch(() => {});
    res.status(201).json({ ...q, id: Number(q.id), unit_price: String(q.unit_price), total_price: String(q.total_price) });
  } catch (err) {
    next(err);
  }
});
