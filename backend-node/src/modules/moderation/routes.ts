import { Router } from "express";
import { prisma } from "../../config/prisma";
import { recordAuditLog } from "../../lib/adminRbac";
import { notifyUser } from "../../lib/notify";
import { serializeUserSummary } from "../../lib/serializers";
import { type AuthenticatedRequest, requireAdminOrModerator, requireAuth } from "../../middleware/auth";
import { HttpError } from "../../middleware/errorHandler";

const TARGET_LINK_MAP: Record<string, string> = {
  seller_profile: "/dashboard/listings",
  product: "/dashboard/listings",
  classified_ad: "/classifieds",
  business_profile: "/dashboard/listings",
  b2b_listing: "/dashboard/listings",
  employer_profile: "/dashboard/listings",
  job: "/dashboard/listings",
  matrimony_profile: "/matrimony",
  service_provider: "/dashboard/listings",
  service: "/dashboard/listings",
  instructor_profile: "/dashboard/courses",
  course: "/dashboard/courses",
};

async function syncTargetRecord(targetType: string, targetId: bigint, decision: string, note: string) {
  const newStatus =
    decision === "approve"
      ? "published"
      : decision === "reject"
      ? "rejected"
      : decision === "request_changes"
      ? "changes_requested"
      : decision === "under_review"
      ? "under_review"
      : "paused";
  const now = new Date();
  const reason = decision === "reject" ? note : "";

  switch (targetType) {
    case "seller_profile":
      await prisma.sellerProfile.updateMany({ where: { id: targetId }, data: { status: newStatus, ...(decision === "approve" ? { is_verified: true } : {}) } });
      break;
    case "product":
      await prisma.product.updateMany({ where: { id: targetId }, data: { status: newStatus, rejection_reason: reason, ...(decision === "approve" ? { published_at: now } : {}) } });
      break;
    case "classified_ad":
      await prisma.classifiedAd.updateMany({ where: { id: targetId }, data: { status: decision === "approve" ? "active" : newStatus, rejection_reason: reason } });
      break;
    case "business_profile":
      await prisma.businessProfile.updateMany({ where: { id: targetId }, data: { status: newStatus, ...(decision === "approve" ? { is_verified: true } : {}) } });
      break;
    case "b2b_listing":
      await prisma.b2BListing.updateMany({ where: { id: targetId }, data: { status: newStatus, rejection_reason: reason } });
      break;
    case "employer_profile":
      await prisma.employerProfile.updateMany({ where: { id: targetId }, data: { status: newStatus, ...(decision === "approve" ? { is_verified: true } : {}) } });
      break;
    case "job":
      await prisma.job.updateMany({ where: { id: targetId }, data: { status: newStatus, rejection_reason: reason } });
      break;
    case "matrimony_profile":
      await prisma.matrimonyProfile.updateMany({ where: { id: targetId }, data: { status: newStatus, ...(decision === "approve" ? { is_verified: true } : {}) } });
      break;
    case "service_provider":
      await prisma.serviceProvider.updateMany({ where: { id: targetId }, data: { status: newStatus, ...(decision === "approve" ? { is_verified: true } : {}) } });
      break;
    case "service":
      await prisma.service.updateMany({ where: { id: targetId }, data: { status: newStatus, rejection_reason: reason } });
      break;
    case "instructor_profile":
      await prisma.instructorProfile.updateMany({ where: { id: targetId }, data: { status: newStatus, ...(decision === "approve" ? { is_verified: true } : {}) } });
      break;
    case "course":
      await prisma.course.updateMany({ where: { id: targetId }, data: { status: newStatus, rejection_reason: reason } });
      break;
    default:
      break;
  }
  return newStatus;
}

async function serializeSubmission(id: bigint) {
  const s = await prisma.listingSubmission.findUnique({
    where: { id },
    include: {
      user: { select: { full_name: true, email: true } },
      reviewed_by: { select: { full_name: true } },
      history: {
        include: { actor: { select: { full_name: true } } },
        orderBy: { created_at: "asc" },
      },
    },
  });
  if (!s) return null;
  return {
    id: Number(s.id),
    user: Number(s.user_id),
    owner_name: s.user.full_name,
    owner_email: s.user.email,
    module: s.module,
    target_type: s.target_type,
    target_id: Number(s.target_id),
    title_snapshot: s.title_snapshot,
    status: s.status,
    rejection_reason: s.rejection_reason,
    changes_requested_notes: s.changes_requested_notes,
    submitted_at: s.submitted_at,
    reviewed_by_name: s.reviewed_by?.full_name ?? null,
    reviewed_at: s.reviewed_at,
    updated_at: s.updated_at,
    history: s.history.map((h) => ({
      id: Number(h.id),
      actor_name: h.actor?.full_name ?? null,
      from_status: h.from_status,
      to_status: h.to_status,
      note: h.note,
      created_at: h.created_at,
    })),
  };
}

export const moderationRouter = Router();

moderationRouter.get("/overview/", requireAuth, requireAdminOrModerator, async (_req, res, next) => {
  try {
    const [
      totalUsers,
      activeUsers,
      verifiedUsers,
      pendingRoles,
      pendingDocs,
      pendingApprovals,
      totalProducts,
      pendingProducts,
      totalSellers,
      totalBusinesses,
      totalB2BListings,
      totalEmployers,
      totalJobs,
      totalMatrimony,
      totalProviders,
      totalServices,
      totalCourses,
      pendingCourses,
      totalOrders,
      totalBookings,
      totalApps,
      totalEnrollments,
      totalPayments,
      paidSum,
      openReports,
      openTickets,
    ] = await Promise.all([
      prisma.user.count({ where: { is_deleted: false } }),
      prisma.user.count({ where: { is_active: true, is_deleted: false, is_suspended: false } }),
      prisma.user.count({ where: { is_verified: true, is_deleted: false } }),
      prisma.userRole.count({ where: { status: "pending" } }),
      prisma.userDocument.count({ where: { status: "pending" } }),
      prisma.listingSubmission.count({ where: { status: { in: ["pending_review", "under_review"] } } }),
      prisma.product.count(),
      prisma.product.count({ where: { status: "pending_review" } }),
      prisma.sellerProfile.count(),
      prisma.businessProfile.count(),
      prisma.b2BListing.count(),
      prisma.employerProfile.count(),
      prisma.job.count(),
      prisma.matrimonyProfile.count(),
      prisma.serviceProvider.count(),
      prisma.service.count(),
      prisma.course.count(),
      prisma.course.count({ where: { status: "pending_review" } }),
      prisma.order.count(),
      prisma.serviceBooking.count(),
      prisma.jobApplication.count(),
      prisma.enrollment.count(),
      prisma.payment.count(),
      prisma.payment.aggregate({ where: { status: "paid" }, _sum: { amount: true } }),
      prisma.report.count({ where: { status: "open" } }),
      prisma.supportTicket.count({ where: { status: "open" } }),
    ]);

    res.json({
      users: {
        total: totalUsers,
        active: activeUsers,
        verified: verifiedUsers,
        pending_role_requests: pendingRoles,
        pending_documents: pendingDocs,
      },
      listings: {
        pending_approvals: pendingApprovals,
        total_products: totalProducts,
        pending_products: pendingProducts,
        total_sellers: totalSellers,
        total_businesses: totalBusinesses,
        total_b2b_listings: totalB2BListings,
        total_employers: totalEmployers,
        total_jobs: totalJobs,
        total_matrimony_profiles: totalMatrimony,
        total_service_providers: totalProviders,
        total_services: totalServices,
        total_courses: totalCourses,
        pending_courses: pendingCourses,
      },
      transactions: {
        total_orders: totalOrders,
        total_bookings: totalBookings,
        total_applications: totalApps,
        total_enrollments: totalEnrollments,
        total_payments: totalPayments,
        paid_revenue_inr: String(paidSum._sum.amount ?? 0),
      },
      moderation: {
        open_reports: openReports,
        open_tickets: openTickets,
      },
    });
  } catch (err) {
    next(err);
  }
});

moderationRouter.get("/my-submissions/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const mod = String(req.query.module || "").trim();
    const rows = await prisma.listingSubmission.findMany({
      where: { user_id: req.user!.id, ...(mod ? { module: mod } : {}) },
      orderBy: { updated_at: "desc" },
    });
    const serialized = (await Promise.all(rows.map((r) => serializeSubmission(r.id)))).filter(Boolean);
    res.json({ count: serialized.length, results: serialized });
  } catch (err) {
    next(err);
  }
});

moderationRouter.get("/approvals/", requireAuth, requireAdminOrModerator, async (req, res, next) => {
  try {
    const mod = String(req.query.module || "").trim();
    const st = String(req.query.status || "").trim();
    const targetType = String(req.query.target_type || "").trim();
    const search = String(req.query.search || "").trim();

    const rows = await prisma.listingSubmission.findMany({
      where: {
        ...(mod ? { module: mod } : {}),
        ...(st ? { status: st } : {}),
        ...(targetType ? { target_type: targetType } : {}),
        ...(search
          ? {
              OR: [
                { title_snapshot: { contains: search } },
                { user: { full_name: { contains: search } } },
              ],
            }
          : {}),
      },
      orderBy: { updated_at: "desc" },
      take: 100,
    });
    const serialized = (await Promise.all(rows.map((r) => serializeSubmission(r.id)))).filter(Boolean);
    res.json({ count: serialized.length, results: serialized });
  } catch (err) {
    next(err);
  }
});

function createDecisionHandler(decision: "approve" | "reject" | "request_changes") {
  return async (req: AuthenticatedRequest, res: import("express").Response, next: import("express").NextFunction) => {
    try {
      const id = BigInt(String(req.params.pk));
      const note = String(req.body?.reason || req.body?.note || "").trim();
      const submission = await prisma.listingSubmission.findUnique({ where: { id } });
      if (!submission) throw new HttpError(404, "Submission not found.");
      if (submission.user_id === req.user!.id) {
        throw new HttpError(403, "Admins and moderators cannot approve or moderate their own submissions.");
      }
      if ((decision === "reject" || decision === "request_changes") && !note) {
        throw new HttpError(400, "A reason or note is required when rejecting or requesting changes.");
      }

      const newStatus =
        decision === "approve"
          ? "published"
          : decision === "reject"
          ? "rejected"
          : "changes_requested";
      const oldStatus = submission.status;

      await prisma.$transaction(async (tx) => {
        await tx.listingSubmission.update({
          where: { id },
          data: {
            status: newStatus,
            reviewed_by_id: req.user!.id,
            reviewed_at: new Date(),
            rejection_reason: decision === "reject" ? note : decision === "approve" ? "" : submission.rejection_reason,
            changes_requested_notes:
              decision === "request_changes" ? note : decision === "approve" ? "" : submission.changes_requested_notes,
          },
        });
        await tx.approvalHistory.create({
          data: {
            submission_id: id,
            actor_id: req.user!.id,
            from_status: oldStatus,
            to_status: newStatus,
            note,
          },
        });
        await tx.moderationAction.create({
          data: {
            admin_user_id: req.user!.id,
            action_type: `listing_${decision}`,
            target_type: submission.target_type,
            target_id: submission.target_id,
            reason: note,
            metadata: { submission_id: Number(id), module: submission.module },
          },
        });
      });

      await syncTargetRecord(submission.target_type, submission.target_id, decision, note);
      await recordAuditLog({
        actorId: req.user!.id,
        action: `listing_${decision}`,
        entityType: submission.target_type,
        entityId: submission.target_id,
        details: { submission_id: Number(id), note },
        req,
      });

      const title =
        decision === "approve"
          ? `Listing Approved: ${submission.title_snapshot}`
          : `Listing Update (${newStatus.replace(/_/g, " ")}): ${submission.title_snapshot}`;
      const message =
        decision === "approve"
          ? `Your ${submission.target_type.replace(/_/g, " ")} '${submission.title_snapshot}' is now published on DealBay.`
          : `Review note: ${note}`;
      await notifyUser(submission.user_id, {
        category: "moderation",
        title,
        message,
        link: TARGET_LINK_MAP[submission.target_type] || "/dashboard/listings",
      }).catch(() => {});

      res.json(await serializeSubmission(id));
    } catch (err) {
      next(err);
    }
  };
}

moderationRouter.post("/approvals/:pk/approve/", requireAuth, requireAdminOrModerator, createDecisionHandler("approve"));
moderationRouter.post("/approvals/:pk/reject/", requireAuth, requireAdminOrModerator, createDecisionHandler("reject"));
moderationRouter.post("/approvals/:pk/request-changes/", requireAuth, requireAdminOrModerator, createDecisionHandler("request_changes"));

moderationRouter.get("/users/", requireAuth, requireAdminOrModerator, async (req, res, next) => {
  try {
    const q = String(req.query.search || "").trim();
    const users = await prisma.user.findMany({
      where: {
        is_deleted: false,
        ...(q
          ? {
              OR: [
                { full_name: { contains: q } },
                { email: { contains: q } },
                { mobile: { contains: q } },
              ],
            }
          : {}),
      },
      orderBy: { created_at: "desc" },
      take: 100,
      select: { id: true },
    });
    const results = (await Promise.all(users.map((u) => serializeUserSummary(u.id)))).filter(Boolean);
    res.json({ count: results.length, results });
  } catch (err) {
    next(err);
  }
});

moderationRouter.post("/users/:pk/action/", requireAuth, requireAdminOrModerator, async (req: AuthenticatedRequest, res, next) => {
  try {
    const pk = BigInt(String(req.params.pk));
    const action = String(req.body?.action || "");
    const reason = String(req.body?.reason || "");
    const target = await prisma.user.findUnique({ where: { id: pk } });
    if (!target) throw new HttpError(404, "User not found.");

    if (target.id === req.user!.id && (action === "suspend" || action === "deactivate")) {
      throw new HttpError(400, "You cannot suspend your own administrator account.");
    }

    if (action === "suspend") {
      await prisma.user.update({
        where: { id: pk },
        data: { is_suspended: true, suspension_reason: reason || "Suspended by administrator" },
      });
    } else if (action === "restore") {
      await prisma.user.update({
        where: { id: pk },
        data: { is_suspended: false, is_active: true, suspension_reason: "" },
      });
    } else if (action === "verify") {
      await prisma.user.update({
        where: { id: pk },
        data: { is_verified: true, email_verified: true },
      });
    } else if (action === "grant_role") {
      const roleCode = String(req.body?.role_code || "");
      const role = await prisma.role.findUnique({ where: { code: roleCode } });
      if (!role) throw new HttpError(404, "Role not found.");
      await prisma.userRole.upsert({
        where: { user_id_role_id: { user_id: pk, role_id: role.id } },
        update: { status: "approved", approved_by_id: req.user!.id, approved_at: new Date() },
        create: {
          user_id: pk,
          role_id: role.id,
          status: "approved",
          notes: "",
          approved_by_id: req.user!.id,
          approved_at: new Date(),
        },
      });
    } else {
      throw new HttpError(400, "Unsupported user action.");
    }

    await recordAuditLog({
      actorId: req.user!.id,
      action: `user_${action}`,
      entityType: "user",
      entityId: pk,
      details: { reason },
      req,
    });
    res.json(await serializeUserSummary(pk));
  } catch (err) {
    next(err);
  }
});

moderationRouter.get("/role-requests/", requireAuth, requireAdminOrModerator, async (req, res, next) => {
  try {
    const statusFilter = String(req.query.status || "pending");
    const rows = await prisma.userRole.findMany({
      where: statusFilter !== "all" ? { status: statusFilter } : {},
      include: {
        user: { select: { full_name: true, email: true } },
        role: { select: { code: true, name: true } },
      },
      orderBy: { created_at: "desc" },
      take: 100,
    });
    res.json({
      results: rows.map((ur) => ({
        id: Number(ur.id),
        user_id: Number(ur.user_id),
        user_name: ur.user.full_name,
        user_email: ur.user.email,
        role_code: ur.role.code,
        role_name: ur.role.name,
        status: ur.status,
        notes: ur.notes,
        created_at: ur.created_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

moderationRouter.post("/role-requests/:pk/decision/", requireAuth, requireAdminOrModerator, async (req: AuthenticatedRequest, res, next) => {
  try {
    const pk = BigInt(String(req.params.pk));
    const decision = String(req.body?.decision || "");
    if (decision !== "approve" && decision !== "reject") {
      throw new HttpError(400, "decision must be 'approve' or 'reject'.");
    }
    const ur = await prisma.userRole.findUnique({ where: { id: pk }, include: { role: true } });
    if (!ur) throw new HttpError(404, "Role request not found.");
    const newStatus = decision === "approve" ? "approved" : "rejected";
    await prisma.userRole.update({
      where: { id: pk },
      data: {
        status: newStatus,
        approved_by_id: req.user!.id,
        approved_at: new Date(),
        notes: req.body?.note !== undefined ? String(req.body.note) : ur.notes,
      },
    });
    await notifyUser(ur.user_id, {
      category: "account",
      title: `Role Request ${newStatus.charAt(0).toUpperCase() + newStatus.slice(1)}`,
      message: `Your request for the ${ur.role.name} role has been ${newStatus}.`,
      link: "/dashboard/profile",
    }).catch(() => {});
    await recordAuditLog({
      actorId: req.user!.id,
      action: `role_${decision}`,
      entityType: "user_role",
      entityId: pk,
      details: { role: ur.role.code, user_id: Number(ur.user_id) },
      req,
    });
    res.json({ id: Number(pk), status: newStatus });
  } catch (err) {
    next(err);
  }
});

moderationRouter.get("/audit-logs/", requireAuth, requireAdminOrModerator, async (_req, res, next) => {
  try {
    const logs = await prisma.auditLog.findMany({
      include: { actor: { select: { full_name: true } } },
      orderBy: { created_at: "desc" },
      take: 100,
    });
    res.json({
      count: logs.length,
      results: logs.map((l) => ({
        id: Number(l.id),
        actor_name: l.actor?.full_name ?? null,
        action: l.action,
        entity_type: l.entity_type,
        entity_id: l.entity_id ? Number(l.entity_id) : null,
        ip_address: l.ip_address,
        details: l.details,
        created_at: l.created_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});
