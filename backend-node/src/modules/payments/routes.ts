import crypto from "node:crypto";
import { Router } from "express";
import Razorpay from "razorpay";
import { env } from "../../config/env";
import { prisma } from "../../config/prisma";
import { cache } from "../../lib/cache";
import { notifyUser } from "../../lib/notify";
import { serializePayment } from "../../lib/serializers";
import {
  type AuthenticatedRequest,
  isAdminOrModerator,
  requireAdminOrModerator,
  requireAuth,
} from "../../middleware/auth";
import { HttpError } from "../../middleware/errorHandler";

function getRazorpayClient(): Razorpay | null {
  if (env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET) {
    return new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET });
  }
  return null;
}

async function resolvePayableAmount(
  userId: bigint,
  mod: string,
  targetType: string,
  targetId: number
): Promise<number> {
  if (mod === "classifieds" && targetType === "featured_ad") {
    const ad = await prisma.classifiedAd.findFirst({ where: { id: BigInt(targetId), owner_id: userId } });
    if (!ad) throw new HttpError(404, "Classified ad not found or not owned by you.");
    return Number(env.CLASSIFIED_FEATURED_FEE_INR);
  }
  if (mod === "advertisements" && targetType === "advertisement") {
    const banner = await prisma.advertisement.findFirst({ where: { id: BigInt(targetId), created_by_id: userId } });
    if (!banner) throw new HttpError(404, "Advertisement not found or not owned by you.");
    return Number(env.ADVERTISEMENT_FEE_INR);
  }
  if (mod === "shopping" && targetType === "order") {
    const order = await prisma.order.findFirst({ where: { id: BigInt(targetId), user_id: userId } });
    if (!order) throw new HttpError(404, "Order not found.");
    return Number(order.total_amount);
  }
  if (mod === "education" && targetType === "course") {
    const course = await prisma.course.findUnique({ where: { id: BigInt(targetId) } });
    if (!course) throw new HttpError(404, "Course not found.");
    return Number(course.price);
  }
  if (mod === "services" && targetType === "booking") {
    const booking = await prisma.serviceBooking.findFirst({ where: { id: BigInt(targetId), customer_id: userId } });
    if (!booking) throw new HttpError(404, "Booking not found.");
    return Number(booking.quoted_price);
  }
  throw new HttpError(400, "Unsupported payment target.");
}

async function markTargetPaid(payment: {
  module: string;
  target_type: string;
  target_id: bigint;
  user_id: bigint;
  amount: unknown;
}) {
  if (payment.module === "classifieds" && payment.target_type === "featured_ad") {
    await prisma.classifiedAd.updateMany({
      where: { id: payment.target_id },
      data: { is_featured: true },
    });
    cache.delete("dealbay:classifieds:active_count");
  } else if (payment.module === "advertisements" && payment.target_type === "advertisement") {
    await prisma.advertisement.updateMany({
      where: { id: payment.target_id },
      data: { status: "published" },
    });
    cache.delete("dealbay:homepage:aggregate");
  } else if (payment.module === "shopping" && payment.target_type === "order") {
    await prisma.order.updateMany({
      where: { id: payment.target_id },
      data: { payment_status: "paid", status: "confirmed" },
    });
  } else if (payment.module === "services" && payment.target_type === "booking") {
    await prisma.serviceBooking.updateMany({
      where: { id: payment.target_id },
      data: { payment_status: "paid" },
    });
  } else if (payment.module === "education" && payment.target_type === "course") {
    const existing = await prisma.enrollment.findFirst({
      where: { student_id: payment.user_id, course_id: payment.target_id },
    });
    if (!existing) {
      await prisma.enrollment.create({
        data: {
          student_id: payment.user_id,
          course_id: payment.target_id,
          payment_status: "paid",
          amount_paid: Number(payment.amount),
          progress_percent: 0,
        },
      });
    }
  }
}

async function markTargetRefunded(payment: { module: string; target_type: string; target_id: bigint }) {
  if (payment.module === "classifieds" && payment.target_type === "featured_ad") {
    await prisma.classifiedAd.updateMany({
      where: { id: payment.target_id },
      data: { is_featured: false },
    });
    cache.delete("dealbay:classifieds:active_count");
  } else if (payment.module === "advertisements" && payment.target_type === "advertisement") {
    await prisma.advertisement.updateMany({
      where: { id: payment.target_id },
      data: { status: "paused" },
    });
    cache.delete("dealbay:homepage:aggregate");
  } else if (payment.module === "shopping" && payment.target_type === "order") {
    await prisma.order.updateMany({
      where: { id: payment.target_id },
      data: { status: "refunded", payment_status: "refunded" },
    });
  } else if (payment.module === "services" && payment.target_type === "booking") {
    await prisma.serviceBooking.updateMany({
      where: { id: payment.target_id },
      data: { status: "cancelled", payment_status: "refunded" },
    });
  }
}

export const paymentsRouter = Router();

paymentsRouter.get("/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const admin = await isAdminOrModerator(req.user!);
    const rows = await prisma.payment.findMany({
      where: admin ? {} : { user_id: req.user!.id },
      orderBy: { created_at: "desc" },
    });
    res.json({ count: rows.length, results: rows.map(serializePayment) });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.post("/create/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const mod = String(req.body?.module || "").trim();
    const targetType = String(req.body?.target_type || "").trim();
    const targetId = Number(req.body?.target_id);
    if (!mod || !targetType || !Number.isFinite(targetId)) {
      throw new HttpError(400, "module, target_type, and target_id are required.");
    }
    const amount = await resolvePayableAmount(req.user!.id, mod, targetType, targetId);
    if (amount <= 0) throw new HttpError(400, "Payable amount must be greater than zero.");

    const existingPaid = await prisma.payment.findFirst({
      where: { user_id: req.user!.id, module: mod, target_type: targetType, target_id: BigInt(targetId), status: "paid" },
    });
    if (existingPaid) throw new HttpError(400, "Payment has already been completed for this item.");

    const orderRef = `DBY-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
    const amountPaise = Math.round(amount * 100);
    const rp = getRazorpayClient();
    if (!rp && env.NODE_ENV === "production") {
      throw new HttpError(503, "Payment gateway is not configured in production.");
    }
    const mode = rp ? "razorpay_live_test" : "razorpay_local_sandbox";

    let rpOrderId = `order_test_${crypto.randomBytes(7).toString("hex")}`;
    if (rp) {
      const rpOrder = await rp.orders.create({ amount: amountPaise, currency: "INR", receipt: orderRef });
      rpOrderId = rpOrder.id;
    }

    const payment = await prisma.payment.create({
      data: {
        user_id: req.user!.id,
        order_reference: orderRef,
        module: mod,
        target_type: targetType,
        target_id: BigInt(targetId),
        amount,
        currency: "INR",
        gateway: "razorpay",
        razorpay_order_id: rpOrderId,
        razorpay_payment_id: "",
        razorpay_signature: "",
        status: "pending",
        failure_reason: "",
        metadata: { mode },
      },
    });

    res.status(201).json({
      payment: serializePayment(payment),
      razorpay: {
        key_id: env.RAZORPAY_KEY_ID || "rzp_test_local_sandbox",
        order_id: rpOrderId,
        amount_paise: amountPaise,
        currency: "INR",
        mode,
      },
    });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.post("/verify/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const paymentId = Number(req.body?.payment_id);
    const rpOrderId = String(req.body?.razorpay_order_id || "");
    const rpPaymentId = String(req.body?.razorpay_payment_id || "");
    const rpSignature = String(req.body?.razorpay_signature || "");
    const sandboxConfirm = Boolean(req.body?.sandbox_confirm);

    const payment = await prisma.payment.findFirst({
      where: { id: BigInt(paymentId), user_id: req.user!.id },
    });
    if (!payment) throw new HttpError(404, "Payment not found.");
    if (payment.status === "paid") {
      res.json({ message: "Payment already verified.", payment: serializePayment(payment) });
      return;
    }

    if (env.RAZORPAY_KEY_SECRET && !sandboxConfirm) {
      const expected = crypto
        .createHmac("sha256", env.RAZORPAY_KEY_SECRET)
        .update(`${rpOrderId}|${rpPaymentId}`)
        .digest("hex");
      const ok =
        rpSignature.length === expected.length &&
        crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(rpSignature));
      if (!ok) {
        await prisma.payment.update({
          where: { id: payment.id },
          data: { status: "failed", failure_reason: "Invalid Razorpay signature." },
        });
        throw new HttpError(400, "Invalid payment signature.");
      }
    } else if (sandboxConfirm && env.NODE_ENV === "production") {
      throw new HttpError(503, "Sandbox confirmation is disabled in production.");
    }

    const updated = await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: "paid",
        razorpay_payment_id: rpPaymentId || `pay_test_${crypto.randomBytes(6).toString("hex")}`,
        razorpay_signature: rpSignature,
      },
    });
    await markTargetPaid(updated);
    await notifyUser(req.user!.id, {
      category: "payment",
      title: "DealBay: Payment Confirmed",
      message: `Payment of ₹${Number(updated.amount).toFixed(2)} (${updated.order_reference}) succeeded.`,
      link: "/dashboard/orders",
      sendEmailTo: req.user!.email,
    });
    res.json({ message: "Payment verified successfully.", payment: serializePayment(updated) });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.post("/webhook/", async (req: AuthenticatedRequest, res, next) => {
  try {
    const secret = env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) throw new HttpError(503, "Webhook secret not configured.");
    const sig = String(req.headers["x-razorpay-signature"] || "");
    const raw = req.rawBody ?? Buffer.from(JSON.stringify(req.body || {}));
    const expected = crypto.createHmac("sha256", secret).update(raw).digest("hex");
    if (!sig || sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) {
      throw new HttpError(400, "Invalid webhook signature.");
    }

    const event = req.body?.event;
    const payload = req.body?.payload || {};
    const entity = payload.payment?.entity || {};
    const rpOrderId = entity.order_id;

    if (rpOrderId) {
      const payment = await prisma.payment.findFirst({ where: { razorpay_order_id: String(rpOrderId) } });
      if (payment && event === "payment.captured" && payment.status !== "paid") {
        const upd = await prisma.payment.update({
          where: { id: payment.id },
          data: { status: "paid", razorpay_payment_id: String(entity.id || "") },
        });
        await markTargetPaid(upd);
      } else if (payment && event === "payment.failed" && payment.status !== "paid") {
        await prisma.payment.update({
          where: { id: payment.id },
          data: { status: "failed", failure_reason: String(entity.error_description || "Payment failed") },
        });
      }
    }

    if (event === "refund.processed") {
      const rfEntity = payload.refund?.entity || {};
      const rfPayId = rfEntity.payment_id;
      if (rfPayId) {
        const payment = await prisma.payment.findFirst({ where: { razorpay_payment_id: String(rfPayId) } });
        if (payment && payment.status !== "refunded") {
          await prisma.payment.update({ where: { id: payment.id }, data: { status: "refunded" } });
          await markTargetRefunded(payment);
          await prisma.refund.updateMany({
            where: { payment_id: payment.id, status: { not: "processed" } },
            data: { status: "processed", razorpay_refund_id: String(rfEntity.id || ""), processed_at: new Date() },
          });
        }
      }
    }

    res.json({ status: "ok" });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.get("/refunds/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const admin = await isAdminOrModerator(req.user!);
    const rows = await prisma.refund.findMany({
      where: admin ? {} : { requested_by_id: req.user!.id },
      orderBy: { created_at: "desc" },
    });
    res.json({ count: rows.length, results: rows });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.post("/refunds/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const paymentId = Number(req.body?.payment_id);
    const reason = String(req.body?.reason || "").trim();
    if (!Number.isFinite(paymentId) || !reason) throw new HttpError(400, "payment_id and reason are required.");
    const payment = await prisma.payment.findFirst({ where: { id: BigInt(paymentId), user_id: req.user!.id } });
    if (!payment) throw new HttpError(404, "Payment not found.");
    if (payment.status !== "paid") throw new HttpError(400, "Only paid transactions are eligible for refunds.");
    const existing = await prisma.refund.findFirst({
      where: { payment_id: payment.id, status: { in: ["requested", "approved", "processed"] } },
    });
    if (existing) throw new HttpError(400, "A refund request already exists for this payment.");
    const refund = await prisma.refund.create({
      data: {
        payment_id: payment.id,
        requested_by_id: req.user!.id,
        amount: payment.amount,
        reason,
        status: "requested",
        razorpay_refund_id: "",
      },
    });
    res.status(201).json(refund);
  } catch (err) {
    next(err);
  }
});

paymentsRouter.post("/refunds/:id/process/", requireAuth, requireAdminOrModerator, async (req: AuthenticatedRequest, res, next) => {
  try {
    const refundId = BigInt(String(req.params.id));
    const action = String(req.body?.action || "");
    if (action !== "approve" && action !== "reject") {
      throw new HttpError(400, "action must be 'approve' or 'reject'.");
    }
    const result = await prisma.$transaction(async (tx) => {
      const refund = await tx.refund.findUnique({ where: { id: refundId }, include: { payment: true } });
      if (!refund) throw new HttpError(404, "Refund not found.");
      if (refund.status === "processed" || refund.status === "rejected") {
        throw new HttpError(400, `Refund has already been ${refund.status}.`);
      }
      if (action === "approve") {
        if (refund.payment.status === "refunded") {
          throw new HttpError(400, "Associated payment has already been refunded.");
        }
        await tx.payment.update({ where: { id: refund.payment_id }, data: { status: "refunded" } });
        return tx.refund.update({
          where: { id: refund.id },
          data: {
            status: "processed",
            processed_by_id: req.user!.id,
            processed_at: new Date(),
            razorpay_refund_id: `rfnd_test_${crypto.randomBytes(6).toString("hex")}`,
          },
          include: { payment: true },
        });
      }
      return tx.refund.update({
        where: { id: refund.id },
        data: { status: "rejected", processed_by_id: req.user!.id, processed_at: new Date() },
        include: { payment: true },
      });
    });

    if (action === "approve") await markTargetRefunded(result.payment);
    await notifyUser(result.requested_by_id, {
      category: "payment",
      title: `Refund ${result.status.charAt(0).toUpperCase() + result.status.slice(1)}`,
      message: `Your refund request of ₹${Number(result.amount).toFixed(2)} has been ${result.status}.`,
      link: "/dashboard/orders",
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});
