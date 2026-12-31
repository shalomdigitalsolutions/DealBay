import crypto from "node:crypto";
import { Router } from "express";
import { prisma } from "../../config/prisma";
import { PUBLIC_STATUSES, upsertSubmission } from "../../lib/adminRbac";
import { notifyUser } from "../../lib/notify";
import { slugify } from "../../lib/serializers";
import { type AuthenticatedRequest, isAdminOrModerator, optionalAuth, requireAuth } from "../../middleware/auth";
import { HttpError } from "../../middleware/errorHandler";

const shortHex = () => crypto.randomBytes(3).toString("hex");

function serializeProduct(p: any) {
  const imgs = Array.isArray(p.images) ? p.images : [];
  const price = Number(p.price);
  const mrp = Number(p.mrp || p.price);
  const discountPct = mrp > price && mrp > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0;
  return {
    id: Number(p.id),
    seller: Number(p.seller_id),
    seller_name: p.seller?.store_name ?? "",
    seller_slug: p.seller?.slug ?? "",
    category: Number(p.category_id),
    category_name: p.category?.name ?? "",
    category_slug: p.category?.slug ?? "",
    title: p.title,
    slug: p.slug,
    brand: p.brand,
    description: p.description,
    price: String(p.price),
    mrp: String(p.mrp),
    discount_percent: discountPct,
    stock_quantity: p.stock_quantity,
    sold_count: p.sold_count,
    city: p.city,
    rating_avg: Number(p.rating_avg),
    review_count: p.review_count,
    is_deal_of_day: p.is_deal_of_day,
    is_bestseller: p.is_bestseller,
    is_handloom: p.is_handloom,
    status: p.status,
    rejection_reason: p.rejection_reason,
    images: imgs.map((i: any) => ({ id: Number(i.id), image_url: i.image_url, is_primary: i.is_primary, sort_order: i.sort_order })),
    primary_image: imgs.find((i: any) => i.is_primary)?.image_url ?? imgs[0]?.image_url ?? "",
    created_at: p.created_at,
  };
}

async function computeCouponDiscount(rawCode: string, subtotal: number): Promise<{ code: string; discount: number }> {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) return { code: "", discount: 0 };
  const coupon = await prisma.coupon.findFirst({ where: { code, is_active: true } });
  if (!coupon) throw new HttpError(400, `Coupon '${code}' is invalid or inactive.`);
  if (coupon.expires_at && coupon.expires_at < new Date()) throw new HttpError(400, `Coupon '${code}' has expired.`);
  if (subtotal < Number(coupon.min_order_amount)) {
    throw new HttpError(400, `Minimum order amount of ₹${coupon.min_order_amount} required for coupon '${code}'.`);
  }
  const raw = (subtotal * Number(coupon.discount_percent)) / 100;
  const discount = Number(Math.min(raw, Number(coupon.max_discount)).toFixed(2));
  return { code, discount };
}

async function serializeCart(userId: bigint) {
  const cart = await prisma.cart.upsert({ where: { user_id: userId }, update: {}, create: { user_id: userId } });
  const items = await prisma.cartItem.findMany({
    where: { cart_id: cart.id },
    include: { product: { include: { images: true, seller: true, category: true } } },
  });
  let subtotal = 0;
  const serializedItems = items.map((i) => {
    const lineTotal = Number(i.product.price) * i.quantity;
    subtotal += lineTotal;
    return {
      id: Number(i.id),
      product: serializeProduct(i.product),
      quantity: i.quantity,
      selected_variant: i.selected_variant,
      line_total: lineTotal.toFixed(2),
    };
  });
  return { id: Number(cart.id), items: serializedItems, item_count: items.reduce((a, b) => a + b.quantity, 0), subtotal: subtotal.toFixed(2) };
}

export const shoppingRouter = Router();

shoppingRouter.get("/home/", async (_req, res, next) => {
  try {
    const baseWhere = { status: { in: PUBLIC_STATUSES }, is_deleted: false };
    const inc = { category: true, seller: true, images: true };
    const [categories, deals, bestsellers, sellers, recent, coupons] = await Promise.all([
      prisma.productCategory.findMany({ where: { is_active: true }, orderBy: { sort_order: "asc" } }),
      prisma.product.findMany({ where: { ...baseWhere, is_deal_of_day: true }, include: inc, take: 8 }),
      prisma.product.findMany({ where: { ...baseWhere, is_bestseller: true }, include: inc, take: 8 }),
      prisma.sellerProfile.findMany({ where: { status: { in: PUBLIC_STATUSES } }, take: 6 }),
      prisma.product.findMany({ where: baseWhere, include: inc, orderBy: { created_at: "desc" }, take: 8 }),
      prisma.coupon.findMany({ where: { is_active: true }, take: 4 }),
    ]);
    res.json({
      categories,
      deals_of_the_day: deals.map(serializeProduct),
      best_sellers: bestsellers.map(serializeProduct),
      electronics: [],
      fashion: [],
      home_kitchen: [],
      handloom_local: [],
      featured_sellers: sellers,
      recent_products: recent.map(serializeProduct),
      coupons,
    });
  } catch (err) {
    next(err);
  }
});

shoppingRouter.get("/categories/", async (_req, res, next) => {
  try {
    res.json(await prisma.productCategory.findMany({ where: { is_active: true }, orderBy: { sort_order: "asc" } }));
  } catch (err) {
    next(err);
  }
});

shoppingRouter.get("/sellers/", optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    if (req.query.mine === "1") {
      if (!req.user) throw new HttpError(401, "Authentication required.");
      res.json(await prisma.sellerProfile.findFirst({ where: { user_id: req.user.id } }));
      return;
    }
    res.json({ results: await prisma.sellerProfile.findMany({ where: { status: { in: PUBLIC_STATUSES } } }) });
  } catch (err) {
    next(err);
  }
});

shoppingRouter.post("/sellers/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const b = req.body || {};
    const storeName = String(b.store_name || "").trim();
    const existing = await prisma.sellerProfile.findFirst({ where: { user_id: req.user!.id } });
    if (!existing && !storeName) throw new HttpError(400, "store_name is required.");
    let seller;
    if (existing) {
      seller = await prisma.sellerProfile.update({
        where: { id: existing.id },
        data: { ...(b.store_name ? { store_name: storeName } : {}), status: "pending_review", is_verified: false },
      });
    } else {
      seller = await prisma.sellerProfile.create({
        data: {
          user_id: req.user!.id,
          store_name: storeName,
          slug: `${slugify(storeName).slice(0, 150)}-${shortHex()}`,
          owner_name: String(b.owner_name || req.user!.full_name),
          contact_email: String(b.contact_email || req.user!.email),
          contact_mobile: String(b.contact_mobile || req.user!.mobile),
          business_address: String(b.business_address || ""),
          description: String(b.description || ""),
          logo_url: String(b.logo_url || ""),
          document_url: String(b.document_url || ""),
          city: String(b.city || ""),
          state: String(b.state || ""),
          gst_number: String(b.gst_number || ""),
          pan_number_masked: String(b.pan_number_masked || ""),
          bank_account_masked: String(b.bank_account_masked || ""),
          ifsc_code: String(b.ifsc_code || ""),
          is_verified: false,
          status: "pending_review",
          rejection_reason: "",
        },
      });
    }
    await upsertSubmission({ userId: req.user!.id, module: "shopping", targetType: "seller_profile", targetId: seller.id, titleSnapshot: `Seller: ${seller.store_name}`, status: "pending_review" });
    res.status(201).json(seller);
  } catch (err) {
    next(err);
  }
});

shoppingRouter.get("/sellers/:slug/", async (req, res, next) => {
  try {
    const s = await prisma.sellerProfile.findFirst({ where: { slug: String(req.params.slug), status: { in: PUBLIC_STATUSES } } });
    if (!s) throw new HttpError(404, "Seller not found.");
    res.json(s);
  } catch (err) {
    next(err);
  }
});

shoppingRouter.get("/seller/dashboard/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const seller = await prisma.sellerProfile.findFirst({ where: { user_id: req.user!.id } });
    if (!seller) {
      res.json({ has_seller_profile: false, seller: null });
      return;
    }
    const [totalProducts, publishedProducts, pendingProducts, rejectedProducts, draftProducts, orders, revAgg] = await Promise.all([
      prisma.product.count({ where: { seller_id: seller.id } }),
      prisma.product.count({ where: { seller_id: seller.id, status: { in: PUBLIC_STATUSES } } }),
      prisma.product.count({ where: { seller_id: seller.id, status: { in: ["pending_review", "under_review"] } } }),
      prisma.product.count({ where: { seller_id: seller.id, status: "rejected" } }),
      prisma.product.count({ where: { seller_id: seller.id, status: "draft" } }),
      prisma.order.findMany({ where: { items: { some: { seller_id: seller.id } } }, take: 5, orderBy: { created_at: "desc" } }),
      prisma.orderItem.aggregate({ where: { seller_id: seller.id, order: { status: { in: ["confirmed", "packed", "shipped", "delivered"] } } }, _sum: { line_total: true } }),
    ]);
    res.json({
      has_seller_profile: true,
      seller,
      stats: {
        total_products: totalProducts,
        published_products: publishedProducts,
        pending_products: pendingProducts,
        rejected_products: rejectedProducts,
        draft_products: draftProducts,
        total_orders: orders.length,
        total_revenue_inr: String(revAgg._sum.line_total ?? "0.00"),
      },
      recent_orders: orders,
    });
  } catch (err) {
    next(err);
  }
});

// Products
shoppingRouter.get("/products/", optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const mine = req.query.mine === "1";
    const admin = req.user ? await isAdminOrModerator(req.user) : false;
    const where: any = mine && req.user ? { seller: { user_id: req.user.id } } : admin ? {} : { status: { in: PUBLIC_STATUSES }, is_deleted: false };
    if (req.query.category) {
      const cat = String(req.query.category);
      if (/^\d+$/.test(cat)) where.category_id = BigInt(cat);
      else where.category = { slug: cat };
    }
    if (req.query.brand) where.brand = { contains: String(req.query.brand) };
    if (req.query.city) where.city = { contains: String(req.query.city) };
    if (req.query.min_price) where.price = { ...(where.price || {}), gte: Number(req.query.min_price) };
    if (req.query.max_price) where.price = { ...(where.price || {}), lte: Number(req.query.max_price) };
    if (req.query.in_stock === "1" || req.query.in_stock === "true") where.stock_quantity = { gt: 0 };
    if (req.query.is_deal === "1") where.is_deal_of_day = true;
    if (req.query.is_bestseller === "1") where.is_bestseller = true;
    if (req.query.is_handloom === "1") where.is_handloom = true;
    if (req.query.search) {
      const q = String(req.query.search).trim();
      where.OR = [{ title: { contains: q } }, { brand: { contains: q } }, { description: { contains: q } }, { category: { name: { contains: q } } }];
    }
    const sort = String(req.query.sort || "newest");
    const orderBy: any =
      sort === "price_asc" ? { price: "asc" } : sort === "price_desc" ? { price: "desc" } : sort === "rating" ? { rating_avg: "desc" } : { created_at: "desc" };
    const rows = await prisma.product.findMany({ where, include: { category: true, seller: true, images: true }, orderBy, take: 100 });
    res.json({ count: rows.length, results: rows.map(serializeProduct) });
  } catch (err) {
    next(err);
  }
});

shoppingRouter.get("/products/:key/", optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const key = String(req.params.key);
    const p = await prisma.product.findFirst({ where: /^\d+$/.test(key) ? { id: BigInt(key) } : { slug: key }, include: { category: true, seller: true, images: true } });
    if (!p) throw new HttpError(404, "Product not found.");
    res.json(serializeProduct(p));
  } catch (err) {
    next(err);
  }
});

shoppingRouter.post("/products/:pk/toggle-pause/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const pk = BigInt(String(req.params.pk));
    const p = await prisma.product.findFirst({ where: { id: pk, seller: { user_id: req.user!.id } } });
    if (!p) throw new HttpError(404, "Product not found.");
    if (p.status !== "published" && p.status !== "paused") throw new HttpError(400, "Only published or paused products can be toggled.");
    const upd = await prisma.product.update({ where: { id: pk }, data: { status: p.status === "published" ? "paused" : "published" }, include: { category: true, seller: true, images: true } });
    res.json(serializeProduct(upd));
  } catch (err) {
    next(err);
  }
});

shoppingRouter.post("/products/:pk/submit/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const pk = BigInt(String(req.params.pk));
    const p = await prisma.product.findFirst({ where: { id: pk, seller: { user_id: req.user!.id } } });
    if (!p) throw new HttpError(404, "Product not found.");
    const upd = await prisma.product.update({ where: { id: pk }, data: { status: "pending_review", rejection_reason: "" }, include: { category: true, seller: true, images: true } });
    await upsertSubmission({ userId: req.user!.id, module: "shopping", targetType: "product", targetId: pk, titleSnapshot: upd.title, status: "pending_review" });
    res.json(serializeProduct(upd));
  } catch (err) {
    next(err);
  }
});

// Cart & Wishlist
shoppingRouter.get("/cart/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    res.json(await serializeCart(req.user!.id));
  } catch (err) {
    next(err);
  }
});

shoppingRouter.post("/cart/items/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const productId = BigInt(String(req.body?.product_id));
    const qty = Math.max(1, Number(req.body?.quantity || 1));
    const variant = String(req.body?.selected_variant || "").trim().slice(0, 160);
    const product = await prisma.product.findFirst({ where: { id: productId, status: { in: PUBLIC_STATUSES } } });
    if (!product) throw new HttpError(404, "Product not found.");
    if (product.stock_quantity < qty) throw new HttpError(400, `Only ${product.stock_quantity} unit(s) available in stock.`);
    const cart = await prisma.cart.upsert({ where: { user_id: req.user!.id }, update: {}, create: { user_id: req.user!.id } });
    const existing = await prisma.cartItem.findFirst({ where: { cart_id: cart.id, product_id: product.id, selected_variant: variant } });
    if (existing) {
      const nextQty = existing.quantity + qty;
      if (product.stock_quantity < nextQty) throw new HttpError(400, `Only ${product.stock_quantity} unit(s) available in stock.`);
      await prisma.cartItem.update({ where: { id: existing.id }, data: { quantity: nextQty } });
    } else {
      await prisma.cartItem.create({ data: { cart_id: cart.id, product_id: product.id, selected_variant: variant, quantity: qty } });
    }
    res.status(201).json(await serializeCart(req.user!.id));
  } catch (err) {
    next(err);
  }
});

shoppingRouter.post("/cart/merge/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const cart = await prisma.cart.upsert({ where: { user_id: req.user!.id }, update: {}, create: { user_id: req.user!.id } });
    for (const entry of items) {
      if (!entry?.product_id) continue;
      const product = await prisma.product.findFirst({ where: { id: BigInt(String(entry.product_id)), status: { in: PUBLIC_STATUSES } } });
      if (!product || product.stock_quantity < 1) continue;
      const qty = Math.min(Math.max(1, Number(entry.quantity || 1)), product.stock_quantity);
      const variant = String(entry.selected_variant || "").trim().slice(0, 160);
      const existing = await prisma.cartItem.findFirst({ where: { cart_id: cart.id, product_id: product.id, selected_variant: variant } });
      if (existing) {
        await prisma.cartItem.update({ where: { id: existing.id }, data: { quantity: Math.min(Math.max(existing.quantity, qty), product.stock_quantity) } });
      } else {
        await prisma.cartItem.create({ data: { cart_id: cart.id, product_id: product.id, selected_variant: variant, quantity: qty } });
      }
    }
    res.json(await serializeCart(req.user!.id));
  } catch (err) {
    next(err);
  }
});

shoppingRouter.patch("/cart/items/:pk/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const pk = BigInt(String(req.params.pk));
    const item = await prisma.cartItem.findFirst({ where: { id: pk, cart: { user_id: req.user!.id } }, include: { product: true } });
    if (!item) throw new HttpError(404, "Cart item not found.");
    const qty = Number(req.body?.quantity || 0);
    if (qty < 1) await prisma.cartItem.delete({ where: { id: pk } });
    else {
      if (item.product.stock_quantity < qty) throw new HttpError(400, `Only ${item.product.stock_quantity} unit(s) available in stock.`);
      await prisma.cartItem.update({ where: { id: pk }, data: { quantity: qty } });
    }
    res.json(await serializeCart(req.user!.id));
  } catch (err) {
    next(err);
  }
});

shoppingRouter.delete("/cart/items/:pk/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    await prisma.cartItem.deleteMany({ where: { id: BigInt(String(req.params.pk)), cart: { user_id: req.user!.id } } });
    res.json(await serializeCart(req.user!.id));
  } catch (err) {
    next(err);
  }
});

shoppingRouter.get("/wishlist/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const items = await prisma.wishlist.findMany({ where: { user_id: req.user!.id }, include: { product: { include: { images: true, seller: true, category: true } } } });
    res.json({ results: items.map((i) => ({ id: Number(i.id), product: serializeProduct(i.product) })) });
  } catch (err) {
    next(err);
  }
});

shoppingRouter.post("/wishlist/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const pid = BigInt(String(req.body?.product_id));
    const product = await prisma.product.findFirst({ where: { id: pid, status: { in: PUBLIC_STATUSES } } });
    if (!product) throw new HttpError(404, "Product not found.");
    const item = await prisma.wishlist.upsert({ where: { user_id_product_id: { user_id: req.user!.id, product_id: pid } }, update: {}, create: { user_id: req.user!.id, product_id: pid } });
    res.status(201).json(item);
  } catch (err) {
    next(err);
  }
});

shoppingRouter.delete("/wishlist/:productId/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    await prisma.wishlist.deleteMany({ where: { user_id: req.user!.id, product_id: BigInt(String(req.params.productId)) } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

shoppingRouter.get("/cart/saved-for-later/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const rows = await prisma.savedForLater.findMany({ where: { user_id: req.user!.id }, include: { product: { include: { images: true, seller: true, category: true } } } });
    res.json({ results: rows.map((r) => ({ id: Number(r.id), product: serializeProduct(r.product), selected_variant: r.selected_variant })) });
  } catch (err) {
    next(err);
  }
});

shoppingRouter.delete("/cart/saved-for-later/:pk/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    await prisma.savedForLater.deleteMany({ where: { id: BigInt(String(req.params.pk)), user_id: req.user!.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// Coupons & Pincode
shoppingRouter.post("/coupons/validate/", async (req, res, next) => {
  try {
    const { code, discount } = await computeCouponDiscount(req.body?.code, Number(req.body?.subtotal || 0));
    res.json({ code, discount_amount: discount.toFixed(2) });
  } catch (err) {
    next(err);
  }
});

shoppingRouter.get("/pincode/:pincode/", (req, res, next) => {
  try {
    const pin = String(req.params.pincode || "").trim();
    if (!/^\d{6}$/.test(pin)) throw new HttpError(400, "Enter a valid 6-digit Indian PIN code.");
    const expressPrefixes = ["50", "56", "40", "60", "11", "41"];
    const days = expressPrefixes.some((pf) => pin.startsWith(pf)) ? 2 : 4;
    res.json({ pincode: pin, serviceable: true, estimated_days: days, cod_eligible: true, message: `Delivery available to ${pin} in ${days}-${days + 1} business days.` });
  } catch (err) {
    next(err);
  }
});

// Orders
shoppingRouter.get("/orders/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const orders = await prisma.order.findMany({ where: { user_id: req.user!.id }, include: { items: true, shipment: true }, orderBy: { created_at: "desc" } });
    res.json({ count: orders.length, results: orders });
  } catch (err) {
    next(err);
  }
});

shoppingRouter.post("/orders/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const cart = await prisma.cart.upsert({ where: { user_id: req.user!.id }, update: {}, create: { user_id: req.user!.id } });
    const items = await prisma.cartItem.findMany({ where: { cart_id: cart.id }, include: { product: { include: { seller: true } } } });
    if (items.length === 0) throw new HttpError(400, "Your cart is empty.");

    let addressSnapshot: Record<string, unknown>;
    if (req.body?.address_id) {
      const addr = await prisma.userAddress.findFirst({ where: { id: BigInt(String(req.body.address_id)), user_id: req.user!.id } });
      if (!addr) throw new HttpError(404, "Address not found.");
      addressSnapshot = { full_name: addr.full_name, phone: addr.phone, address_line1: addr.address_line1, address_line2: addr.address_line2, city: addr.city, state: addr.state, pincode: addr.pincode };
    } else if (req.body?.shipping_address && req.body.shipping_address.city && req.body.shipping_address.pincode) {
      addressSnapshot = req.body.shipping_address;
    } else {
      throw new HttpError(400, "A valid shipping address is required.");
    }

    let subtotal = 0;
    for (const item of items) {
      if (item.product.stock_quantity < item.quantity) throw new HttpError(400, `Insufficient stock for ${item.product.title}.`);
      subtotal += Number(item.product.price) * item.quantity;
    }
    const { code: couponCode, discount } = await computeCouponDiscount(req.body?.coupon_code, subtotal);
    const deliveryMethod = String(req.body?.delivery_method || "standard");
    const shippingFee = deliveryMethod === "express" ? 99 : subtotal >= 999 ? 0 : 49;
    const totalAmount = Math.max(1, subtotal - discount + shippingFee);

    const order = await prisma.$transaction(async (tx) => {
      const ord = await tx.order.create({
        data: {
          order_number: `ORD-${crypto.randomBytes(5).toString("hex").toUpperCase()}`,
          user_id: req.user!.id,
          shipping_address_snapshot: addressSnapshot as never,
          delivery_method: deliveryMethod,
          coupon_code: couponCode,
          discount_amount: discount,
          subtotal,
          shipping_fee: shippingFee,
          total_amount: totalAmount,
          status: "pending_payment",
          payment_status: "pending",
          payment_method: String(req.body?.payment_method || "razorpay"),
          notes: String(req.body?.notes || ""),
        },
      });
      for (const item of items) {
        await tx.orderItem.create({
          data: {
            order_id: ord.id,
            product_id: item.product_id,
            seller_id: item.product.seller_id,
            title_snapshot: item.product.title,
            selected_variant: item.selected_variant,
            unit_price: item.product.price,
            quantity: item.quantity,
            line_total: Number(item.product.price) * item.quantity,
            fulfillment_status: "pending",
          },
        });
        await tx.product.update({
          where: { id: item.product_id },
          data: { stock_quantity: { decrement: item.quantity }, sold_count: { increment: item.quantity } },
        });
      }
      await tx.shipment.create({
        data: { order_id: ord.id, courier_name: "DealBay Express Logistics", tracking_number: `DBYTRK${String(ord.id).padStart(6, "0")}`, status: "preparing", notes: "" },
      });
      await tx.cartItem.deleteMany({ where: { cart_id: cart.id } });
      return ord;
    });

    for (const item of items) {
      await notifyUser(item.product.seller.user_id, { category: "order", title: `New Order ${order.order_number}`, message: `You received an order for ${item.product.title}.`, link: "/dashboard/orders" }).catch(() => {});
    }
    const fresh = await prisma.order.findUnique({ where: { id: order.id }, include: { items: true, shipment: true } });
    res.status(201).json(fresh);
  } catch (err) {
    next(err);
  }
});

shoppingRouter.post("/orders/:pk/:actionType/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const pk = BigInt(String(req.params.pk));
    const actionType = String(req.params.actionType);
    const order = await prisma.order.findFirst({ where: { id: pk, user_id: req.user!.id }, include: { items: true } });
    if (!order) throw new HttpError(404, "Order not found.");
    if (actionType === "cancel") {
      if (!["pending_payment", "confirmed", "packed"].includes(order.status)) throw new HttpError(400, "Order cannot be cancelled after shipment.");
      await prisma.order.update({ where: { id: pk }, data: { status: "cancelled" } });
      for (const item of order.items) {
        await prisma.product.update({ where: { id: item.product_id }, data: { stock_quantity: { increment: item.quantity } } });
      }
      res.json(await prisma.order.findUnique({ where: { id: pk }, include: { items: true, shipment: true } }));
      return;
    }
    if (actionType === "return") {
      if (order.status !== "delivered") throw new HttpError(400, "Only delivered orders are eligible for return requests.");
      const updated = await prisma.order.update({ where: { id: pk }, data: { status: "return_requested", notes: `${order.notes}\nReturn reason: ${req.body?.reason || ""}`.trim() }, include: { items: true, shipment: true } });
      res.json(updated);
      return;
    }
    throw new HttpError(400, "Invalid action.");
  } catch (err) {
    next(err);
  }
});

shoppingRouter.get("/seller/orders/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const seller = await prisma.sellerProfile.findFirst({ where: { user_id: req.user!.id } });
    if (!seller) {
      res.json({ results: [] });
      return;
    }
    const orders = await prisma.order.findMany({ where: { items: { some: { seller_id: seller.id } } }, include: { items: true, shipment: true }, orderBy: { created_at: "desc" } });
    res.json({ results: orders });
  } catch (err) {
    next(err);
  }
});

shoppingRouter.post("/seller/orders/:pk/status/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const pk = BigInt(String(req.params.pk));
    const seller = await prisma.sellerProfile.findFirst({ where: { user_id: req.user!.id } });
    if (!seller) throw new HttpError(404, "Seller profile not found.");
    const order = await prisma.order.findFirst({ where: { id: pk, items: { some: { seller_id: seller.id } } } });
    if (!order) throw new HttpError(404, "Order not found.");
    const newStatus = String(req.body?.status || "");
    if (!["confirmed", "packed", "shipped", "delivered"].includes(newStatus)) throw new HttpError(400, "Invalid fulfillment status.");
    await prisma.order.update({ where: { id: pk }, data: { status: newStatus } });
    await prisma.orderItem.updateMany({ where: { order_id: pk, seller_id: seller.id }, data: { fulfillment_status: newStatus } });
    await prisma.shipment.updateMany({
      where: { order_id: pk },
      data: { status: newStatus, ...(newStatus === "shipped" ? { shipped_at: new Date() } : {}), ...(newStatus === "delivered" ? { delivered_at: new Date() } : {}) },
    });
    await notifyUser(order.user_id, { category: "order", title: `Order ${order.order_number} ${newStatus}`, message: `Your order ${order.order_number} status is now ${newStatus}.`, link: "/dashboard/orders" }).catch(() => {});
    res.json(await prisma.order.findUnique({ where: { id: pk }, include: { items: true, shipment: true } }));
  } catch (err) {
    next(err);
  }
});

// Reviews
shoppingRouter.get("/products/:productId/reviews/", async (req, res, next) => {
  try {
    const rows = await prisma.productReview.findMany({ where: { product_id: BigInt(String(req.params.productId)) }, include: { user: { select: { full_name: true } } }, orderBy: { created_at: "desc" } });
    res.json({ count: rows.length, results: rows.map((r) => ({ ...r, id: Number(r.id), user_name: r.user.full_name })) });
  } catch (err) {
    next(err);
  }
});

shoppingRouter.post("/products/:productId/reviews/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const productId = BigInt(String(req.params.productId));
    const purchased = await prisma.order.findFirst({
      where: { user_id: req.user!.id, items: { some: { product_id: productId } }, status: { in: ["confirmed", "packed", "shipped", "delivered"] } },
    });
    if (!purchased) throw new HttpError(403, "You can only review products you have purchased.");
    const dup = await prisma.productReview.findFirst({ where: { product_id: productId, user_id: req.user!.id } });
    if (dup) throw new HttpError(400, "You have already reviewed this product.");
    const rev = await prisma.productReview.create({
      data: {
        product_id: productId,
        user_id: req.user!.id,
        order_id: purchased.id,
        rating: Math.min(5, Math.max(1, Number(req.body?.rating || 5))),
        title: String(req.body?.title || ""),
        comment: String(req.body?.comment || ""),
      },
    });
    const agg = await prisma.productReview.aggregate({ where: { product_id: productId }, _avg: { rating: true }, _count: { id: true } });
    await prisma.product.update({ where: { id: productId }, data: { rating_avg: Number((agg._avg.rating ?? 0).toFixed(2)), review_count: agg._count.id } });
    res.status(201).json(rev);
  } catch (err) {
    next(err);
  }
});

shoppingRouter.get("/reviews/mine/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const rows = await prisma.productReview.findMany({ where: { user_id: req.user!.id }, include: { product: { select: { title: true } } }, orderBy: { created_at: "desc" } });
    res.json({ count: rows.length, results: rows });
  } catch (err) {
    next(err);
  }
});
