import type { NextFunction, Response } from "express";
import { prisma } from "../config/prisma";
import { notifyUser } from "./notify";
import { maskPhone } from "./serializers";
import type { AuthenticatedRequest } from "../middleware/auth";
import { HttpError } from "../middleware/errorHandler";

export const PUBLIC_STATUSES = ["active", "approved", "live", "published"];

export const MODULE_ROLE_MAP: Record<string, string> = {
  shopping: "shopping_admin",
  classifieds: "classifieds_admin",
  b2b: "b2b_admin",
  jobs: "jobs_admin",
  matrimony: "matrimony_admin",
  services: "services_admin",
  training: "training_admin",
};

export const ALL_MODULE_ADMIN_ROLES = Object.values(MODULE_ROLE_MAP);

export function getClientIp(req?: AuthenticatedRequest): string | null {
  if (!req) return null;
  const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  const ip = fwd || req.ip || "";
  return ip ? ip.slice(0, 39) : null;
}

export async function recordAuditLog(params: {
  actorId?: bigint | null;
  action: string;
  entityType: string;
  entityId?: bigint | number | null;
  details?: Record<string, unknown>;
  req?: AuthenticatedRequest;
}) {
  return prisma.auditLog.create({
    data: {
      actor_id: params.actorId ?? null,
      action: params.action.slice(0, 100),
      entity_type: params.entityType.slice(0, 60),
      entity_id:
        params.entityId !== undefined && params.entityId !== null ? BigInt(params.entityId) : null,
      ip_address: getClientIp(params.req),
      details: (params.details || {}) as never,
    },
  });
}

export async function logAdminActivity(params: {
  actorId?: bigint | null;
  action: string;
  moduleCode?: string;
  targetType?: string;
  targetId?: bigint | number | null;
  description?: string;
  metadata?: Record<string, unknown>;
  req?: AuthenticatedRequest;
}) {
  const moduleCode = (params.moduleCode || "global").slice(0, 40);
  const targetType = (params.targetType || "").slice(0, 60);
  const description = params.description || "";
  const metadata = params.metadata || {};

  const entry = await prisma.adminActivityLog.create({
    data: {
      admin_user_id: params.actorId ?? null,
      module_code: moduleCode,
      action: params.action.slice(0, 80),
      target_type: targetType,
      target_id:
        params.targetId !== undefined && params.targetId !== null ? BigInt(params.targetId) : null,
      description,
      ip_address: getClientIp(params.req),
      metadata: metadata as never,
    },
  });

  await recordAuditLog({
    actorId: params.actorId,
    action: params.action,
    entityType: targetType || moduleCode,
    entityId: params.targetId,
    details: { module: moduleCode, description, ...metadata },
    req: params.req,
  });

  return entry;
}

export async function getActiveAdminProfile(userId: bigint) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, is_active: true, is_suspended: true, is_deleted: true, is_superuser: true },
  });
  if (!user || !user.is_active || user.is_suspended || user.is_deleted) return null;

  let profile = await prisma.adminProfile.findUnique({ where: { user_id: user.id } });
  if (profile && profile.is_active) return profile;
  if (!profile && user.is_superuser) {
    profile = await prisma.adminProfile.create({
      data: {
        user_id: user.id,
        admin_code: `SA-${String(user.id).padStart(4, "0")}`,
        title: "Super Administrator",
        department: "Executive",
        is_super_admin: true,
        is_active: true,
      },
    });
    return profile;
  }
  return null;
}

export async function isSuperAdminUser(userId: bigint): Promise<boolean> {
  const profile = await getActiveAdminProfile(userId);
  if (!profile) return false;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { is_superuser: true },
  });
  if (profile.is_super_admin || user?.is_superuser) return true;
  const sr = await prisma.userRole.findFirst({
    where: { user_id: userId, status: "approved", role: { code: "super_admin" } },
    select: { id: true },
  });
  return Boolean(sr);
}

export async function getAssignedModuleCodes(userId: bigint): Promise<string[]> {
  const profile = await getActiveAdminProfile(userId);
  if (!profile) return [];
  if (await isSuperAdminUser(userId)) return Object.keys(MODULE_ROLE_MAP);

  const assigns = await prisma.adminModuleAssignment.findMany({
    where: { admin_profile_id: profile.id, is_active: true, module: { is_active: true } },
    include: { module: { select: { code: true } } },
  });
  return assigns.map((a) => a.module.code);
}

export async function hasModuleAccess(
  userId: bigint,
  moduleCode: string,
  requiredPerm?: string
): Promise<boolean> {
  const profile = await getActiveAdminProfile(userId);
  if (!profile) return false;
  if (await isSuperAdminUser(userId)) return true;

  const assignment = await prisma.adminModuleAssignment.findFirst({
    where: { admin_profile_id: profile.id, module: { code: moduleCode }, is_active: true },
    include: {
      module: true,
      admin_module_assignments_permissions_links: { include: { toRef: true } },
    },
  });
  if (!assignment) return false;

  const expectedRole = MODULE_ROLE_MAP[moduleCode];
  if (expectedRole) {
    const hasRole = await prisma.userRole.findFirst({
      where: { user_id: userId, status: "approved", role: { code: expectedRole } },
      select: { id: true },
    });
    if (!hasRole) return false;
  }

  if (requiredPerm) {
    const permCodes = new Set(
      assignment.admin_module_assignments_permissions_links.map((l) => l.toRef.code)
    );
    if (permCodes.size > 0 && !permCodes.has(requiredPerm)) return false;
  }
  return true;
}

export async function requireModulePerm(userId: bigint, moduleCode: string, perm: string) {
  if (!(await hasModuleAccess(userId, moduleCode, perm))) {
    throw new HttpError(403, `You lack the '${perm}' permission for the ${moduleCode} module.`);
  }
}

export async function requireAnyAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      res.status(401).json({ detail: "Authentication credentials were not provided." });
      return;
    }
    const profile = await getActiveAdminProfile(req.user.id);
    if (!profile) {
      res.status(403).json({ detail: "Administrator privileges required." });
      return;
    }
    const superFlag = await isSuperAdminUser(req.user.id);
    const modules = await getAssignedModuleCodes(req.user.id);
    if (!superFlag && modules.length === 0) {
      res.status(403).json({ detail: "Administrator privileges required." });
      return;
    }
    next();
  } catch (err) {
    next(err);
  }
}

export async function requireSuperAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      res.status(401).json({ detail: "Authentication credentials were not provided." });
      return;
    }
    if (!(await isSuperAdminUser(req.user.id))) {
      res.status(403).json({ detail: "Super Admin privileges required for this action." });
      return;
    }
    next();
  } catch (err) {
    next(err);
  }
}

export function requireModuleAccess(moduleCode: string) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        res.status(401).json({ detail: "Authentication credentials were not provided." });
        return;
      }
      const allowed = await hasModuleAccess(req.user.id, moduleCode);
      if (!allowed) {
        await logAdminActivity({
          actorId: req.user.id,
          moduleCode,
          action: "unauthorized_access_attempt",
          targetType: "endpoint",
          description: `Denied ${req.method} ${req.originalUrl} for ${req.user.email}`,
          req,
        }).catch(() => {});
        res.status(403).json({ detail: "You do not have permission to access this module." });
        return;
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

export async function serializeAdminSession(userId: bigint) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new HttpError(404, "User not found.");

  const profile = await getActiveAdminProfile(userId);
  const superFlag = await isSuperAdminUser(userId);
  const moduleCodes = await getAssignedModuleCodes(userId);

  const assignments: Array<{
    id: number;
    module_code: string;
    module_name: string;
    admin_route: string;
    permissions: string[];
  }> = [];

  if (profile) {
    const rows = await prisma.adminModuleAssignment.findMany({
      where: { admin_profile_id: profile.id, is_active: true },
      include: {
        module: true,
        admin_module_assignments_permissions_links: { include: { toRef: true } },
      },
    });
    for (const a of rows) {
      assignments.push({
        id: Number(a.id),
        module_code: a.module.code,
        module_name: a.module.name,
        admin_route: a.module.admin_route,
        permissions: a.admin_module_assignments_permissions_links.map((l) => l.toRef.code),
      });
    }
  }

  let defaultRoute = "/admin/login";
  let roleCode = "none";
  let roleLabel = "No Module Assigned";
  if (superFlag) {
    defaultRoute = "/super-admin/dashboard";
    roleCode = "super_admin";
    roleLabel = "Super Admin";
  } else if (assignments.length > 0) {
    defaultRoute = assignments[0].admin_route;
    roleCode = `${assignments[0].module_code}_admin`;
    roleLabel = `${assignments[0].module_name} Admin`;
  }

  const unreadNotifications = await prisma.notification.count({
    where: { user_id: user.id, is_read: false },
  });

  return {
    id: Number(user.id),
    admin_profile_id: profile ? Number(profile.id) : null,
    admin_code: profile?.admin_code ?? "",
    full_name: user.full_name,
    email: user.email,
    mobile: user.mobile,
    title: profile?.title ?? "Administrator",
    department: profile?.department ?? "",
    is_super_admin: superFlag,
    is_active: Boolean(profile?.is_active),
    role_code: roleCode,
    role_label: roleLabel,
    assigned_modules: moduleCodes,
    assignments,
    default_route: defaultRoute,
    last_login_at: profile?.last_login_at ? profile.last_login_at.toISOString() : null,
    unread_notifications: unreadNotifications,
  };
}

export async function notifyAdmins(params: {
  title: string;
  message: string;
  category?: string;
  link?: string;
  moduleCode?: string | null;
}) {
  const activeAdmins = await prisma.adminProfile.findMany({
    where: { is_active: true, user: { is_active: true } },
    select: { id: true, user_id: true, is_super_admin: true },
  });
  let targetUserIds = new Set(activeAdmins.map((a) => a.user_id));

  if (params.moduleCode) {
    const superIds = activeAdmins.filter((a) => a.is_super_admin).map((a) => a.user_id);
    const modAssigns = await prisma.adminModuleAssignment.findMany({
      where: { is_active: true, module: { code: params.moduleCode } },
      include: { admin_profile: { select: { user_id: true, is_active: true } } },
    });
    const modUserIds = modAssigns.filter((m) => m.admin_profile.is_active).map((m) => m.admin_profile.user_id);
    targetUserIds = new Set([...superIds, ...modUserIds]);
  }

  for (const uid of targetUserIds) {
    await notifyUser(uid, {
      category: params.category || "system",
      title: params.title.slice(0, 180),
      message: params.message,
      link: params.link || "/super-admin/dashboard",
    }).catch(() => {});
  }
}

export async function moduleLiveStats(code: string) {
  const sumPaid = async (mod: string) => {
    const agg = await prisma.payment.aggregate({
      where: { module: mod, status: "paid" },
      _sum: { amount: true },
    });
    return Number(agg._sum.amount ?? 0);
  };

  if (code === "shopping") {
    const [totalListings, pendingApprovals, totalUsers, revenue] = await Promise.all([
      prisma.product.count(),
      prisma.product.count({ where: { status: { in: ["pending_review", "under_review"] } } }),
      prisma.sellerProfile.count(),
      sumPaid("shopping"),
    ]);
    return { total_listings: totalListings, pending_approvals: pendingApprovals, total_users: totalUsers, revenue };
  }
  if (code === "classifieds") {
    const [totalListings, pendingApprovals, distinctPhones, revenue] = await Promise.all([
      prisma.classifiedAd.count(),
      prisma.classifiedAd.count({ where: { status: "pending_review" } }),
      prisma.classifiedAd.findMany({ distinct: ["seller_phone"], select: { seller_phone: true } }),
      sumPaid("classifieds"),
    ]);
    return { total_listings: totalListings, pending_approvals: pendingApprovals, total_users: distinctPhones.length, revenue };
  }
  if (code === "b2b") {
    const [b2bListings, businesses, pendingBiz, pendingList, revenue] = await Promise.all([
      prisma.b2BListing.count(),
      prisma.businessProfile.count(),
      prisma.businessProfile.count({ where: { status: "pending_review" } }),
      prisma.b2BListing.count({ where: { status: "pending_review" } }),
      sumPaid("b2b"),
    ]);
    return {
      total_listings: b2bListings + businesses,
      pending_approvals: pendingBiz + pendingList,
      total_users: businesses,
      revenue,
    };
  }
  if (code === "jobs") {
    const [jobs, pendingJobs, employers, applicants, revenue] = await Promise.all([
      prisma.job.count(),
      prisma.job.count({ where: { status: "pending_review" } }),
      prisma.employerProfile.count(),
      prisma.jobApplication.findMany({ distinct: ["applicant_id"], select: { applicant_id: true } }),
      sumPaid("jobs"),
    ]);
    return {
      total_listings: jobs,
      pending_approvals: pendingJobs,
      total_users: employers + applicants.length,
      revenue,
    };
  }
  if (code === "matrimony") {
    const [profiles, pendingProfiles, revenue] = await Promise.all([
      prisma.matrimonyProfile.count(),
      prisma.matrimonyProfile.count({ where: { status: "pending_review" } }),
      sumPaid("matrimony"),
    ]);
    return { total_listings: profiles, pending_approvals: pendingProfiles, total_users: profiles, revenue };
  }
  if (code === "services") {
    const [services, pendingSvc, pendingProv, providers, revenue] = await Promise.all([
      prisma.service.count(),
      prisma.service.count({ where: { status: "pending_review" } }),
      prisma.serviceProvider.count({ where: { status: "pending_review" } }),
      prisma.serviceProvider.count(),
      sumPaid("services"),
    ]);
    return {
      total_listings: services,
      pending_approvals: pendingSvc + pendingProv,
      total_users: providers,
      revenue,
    };
  }
  if (code === "training") {
    const [courses, pendingCourses, instructors, students, revenue] = await Promise.all([
      prisma.course.count(),
      prisma.course.count({ where: { status: "pending_review" } }),
      prisma.instructorProfile.count(),
      prisma.enrollment.findMany({ distinct: ["student_id"], select: { student_id: true } }),
      sumPaid("education"),
    ]);
    return {
      total_listings: courses,
      pending_approvals: pendingCourses,
      total_users: instructors + students.length,
      revenue,
    };
  }
  return { total_listings: 0, pending_approvals: 0, total_users: 0, revenue: 0 };
}

export async function upsertSubmission(params: {
  userId: bigint;
  module: string;
  targetType: string;
  targetId: bigint;
  titleSnapshot: string;
  status: string;
}) {
  const now = new Date();
  const existing = await prisma.listingSubmission.findUnique({
    where: { target_type_target_id: { target_type: params.targetType, target_id: params.targetId } },
  });
  const fromStatus = existing?.status ?? "";
  const sub = await prisma.listingSubmission.upsert({
    where: { target_type_target_id: { target_type: params.targetType, target_id: params.targetId } },
    update: {
      user_id: params.userId,
      module: params.module,
      title_snapshot: params.titleSnapshot.slice(0, 240),
      status: params.status,
      submitted_at: params.status === "pending_review" ? now : existing?.submitted_at ?? null,
    },
    create: {
      user_id: params.userId,
      module: params.module,
      target_type: params.targetType,
      target_id: params.targetId,
      title_snapshot: params.titleSnapshot.slice(0, 240),
      status: params.status,
      rejection_reason: "",
      changes_requested_notes: "",
      submitted_at: params.status === "pending_review" ? now : null,
    },
  });
  if (fromStatus !== params.status) {
    await prisma.approvalHistory.create({
      data: {
        submission_id: sub.id,
        actor_id: params.userId,
        from_status: fromStatus,
        to_status: params.status,
        note: "Submitted by owner",
      },
    });
  }
  return sub;
}

export { maskPhone };
