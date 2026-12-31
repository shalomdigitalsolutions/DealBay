import { Router } from "express";
import rateLimit from "express-rate-limit";
import { prisma } from "../../config/prisma";
import {
  getActiveAdminProfile,
  isSuperAdminUser,
  logAdminActivity,
  MODULE_ROLE_MAP,
  moduleLiveStats,
  notifyAdmins,
  requireAnyAdmin,
  requireSuperAdmin,
  serializeAdminSession,
} from "../../lib/adminRbac";
import { cache } from "../../lib/cache";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../../lib/jwt";
import { hashPassword, verifyPassword } from "../../lib/password";
import { type AuthenticatedRequest, requireAuth } from "../../middleware/auth";
import { HttpError } from "../../middleware/errorHandler";

const adminAuthLimiter = rateLimit({
  windowMs: 60_000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { detail: "Too many admin login attempts. Please wait a minute." },
});

function parsePagination(query: Record<string, unknown>, defaultSize = 15) {
  const page = Math.max(1, Number.parseInt(String(query.page || "1"), 10) || 1);
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(String(query.page_size || String(defaultSize)), 10) || defaultSize));
  return { page, pageSize, skip: (page - 1) * pageSize };
}

function csvEscape(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  // Protect against CSV formula injection in spreadsheet apps
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

async function revokeAllTokens(userId: bigint) {
  const tokens = await prisma.jwtOutstandingToken.findMany({ where: { user_id: userId } });
  for (const t of tokens) {
    await prisma.jwtBlacklistedToken.upsert({
      where: { token_id: t.id },
      update: {},
      create: { token_id: t.id, blacklisted_at: new Date() },
    });
  }
  await prisma.userSession.updateMany({ where: { user_id: userId, is_active: true }, data: { is_active: false } });
}

export const adminAuthSuperRouter = Router();

// ==================== ADMIN AUTH & SESSION ====================
adminAuthSuperRouter.post("/auth/login/", adminAuthLimiter, async (req: AuthenticatedRequest, res, next) => {
  try {
    const identifier = String(req.body?.email || req.body?.identifier || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    if (!identifier || !password) {
      throw new HttpError(400, "Email and password are required.");
    }
    const user = await prisma.user.findFirst({
      where: { OR: [{ email: identifier }, { mobile: identifier }] },
    });
    if (!user) throw new HttpError(401, "Invalid administrator credentials.");

    const check = await verifyPassword(password, user.password);
    if (!check.valid) throw new HttpError(401, "Invalid administrator credentials.");
    if (user.is_suspended || !user.is_active) {
      throw new HttpError(403, "This administrator account is inactive or suspended.");
    }
    if (check.needsUpgrade) {
      const upgraded = await hashPassword(password);
      await prisma.user.update({ where: { id: user.id }, data: { password: upgraded } });
    }

    const profile = await getActiveAdminProfile(user.id);
    if (!profile) {
      throw new HttpError(403, "Access denied. This account does not have administrator privileges.");
    }
    const superFlag = await isSuperAdminUser(user.id);
    if (!superFlag) {
      const hasAssign = await prisma.adminModuleAssignment.findFirst({
        where: { admin_profile_id: profile.id, is_active: true },
        select: { id: true },
      });
      if (!hasAssign) {
        throw new HttpError(403, "No active module is assigned to this administrator. Contact Super Admin.");
      }
    }

    await prisma.adminProfile.update({
      where: { id: profile.id },
      data: { last_login_at: new Date() },
    });

    const access = signAccessToken(Number(user.id));
    const refresh = signRefreshToken(Number(user.id));
    await prisma.jwtOutstandingToken.create({
      data: {
        user_id: user.id,
        jti: refresh.jti,
        token: refresh.token,
        created_at: new Date(),
        expires_at: refresh.expiresAt,
      },
    });
    const session = await serializeAdminSession(user.id);
    await logAdminActivity({
      actorId: user.id,
      moduleCode: session.is_super_admin ? "global" : session.assigned_modules[0] || "global",
      action: "admin_login",
      targetType: "admin",
      targetId: profile.id,
      description: `${user.full_name} signed into DealBay Admin Portal (${session.role_label})`,
      req,
    });
    res.json({
      tokens: { access: access.token, refresh: refresh.token },
      admin: session,
    });
  } catch (err) {
    next(err);
  }
});

adminAuthSuperRouter.post("/auth/logout/", requireAuth, requireAnyAdmin, async (req: AuthenticatedRequest, res, next) => {
  try {
    const refreshRaw = String(req.body?.refresh || "").trim();
    if (refreshRaw) {
      try {
        const payload = verifyRefreshToken(refreshRaw);
        const stored = await prisma.jwtOutstandingToken.findFirst({ where: { jti: payload.jti } });
        if (stored) {
          await prisma.jwtBlacklistedToken.upsert({
            where: { token_id: stored.id },
            update: {},
            create: { token_id: stored.id, blacklisted_at: new Date() },
          });
        }
      } catch {
        // Ignore invalid refresh on logout
      }
    }
    const session = await serializeAdminSession(req.user!.id);
    await logAdminActivity({
      actorId: req.user!.id,
      moduleCode: session.is_super_admin ? "global" : session.assigned_modules[0] || "global",
      action: "admin_logout",
      targetType: "admin",
      targetId: session.admin_profile_id,
      description: `${req.user!.full_name} logged out of Admin Portal`,
      req,
    });
    res.json({ detail: "Logged out successfully." });
  } catch (err) {
    next(err);
  }
});

adminAuthSuperRouter.get("/auth/me/", requireAuth, requireAnyAdmin, async (req: AuthenticatedRequest, res, next) => {
  try {
    res.json(await serializeAdminSession(req.user!.id));
  } catch (err) {
    next(err);
  }
});

adminAuthSuperRouter.post("/auth/change-password/", requireAuth, requireAnyAdmin, adminAuthLimiter, async (req: AuthenticatedRequest, res, next) => {
  try {
    const current = String(req.body?.current_password || "");
    const newPw = String(req.body?.new_password || "");
    if (newPw.length < 8) throw new HttpError(400, "New password must be at least 8 characters.");
    const check = await verifyPassword(current, req.user!.password);
    if (!check.valid) throw new HttpError(400, "Current password is incorrect.");
    const pwHash = await hashPassword(newPw);
    await prisma.user.update({ where: { id: req.user!.id }, data: { password: pwHash } });
    await revokeAllTokens(req.user!.id);
    await logAdminActivity({
      actorId: req.user!.id,
      moduleCode: "global",
      action: "admin_password_changed",
      targetType: "admin",
      targetId: req.user!.id,
      description: `${req.user!.full_name} updated their password`,
      req,
    });
    res.json({ detail: "Password updated successfully." });
  } catch (err) {
    next(err);
  }
});

// ==================== ADMIN NOTIFICATIONS ====================
adminAuthSuperRouter.get("/notifications/", requireAuth, requireAnyAdmin, async (req: AuthenticatedRequest, res, next) => {
  try {
    const [rows, unread] = await Promise.all([
      prisma.notification.findMany({
        where: { user_id: req.user!.id },
        orderBy: { created_at: "desc" },
        take: 30,
      }),
      prisma.notification.count({ where: { user_id: req.user!.id, is_read: false } }),
    ]);
    res.json({
      results: rows.map((n) => ({
        id: Number(n.id),
        category: n.category,
        title: n.title,
        message: n.message,
        link: n.link,
        is_read: n.is_read,
        created_at: n.created_at.toISOString(),
      })),
      unread_count: unread,
    });
  } catch (err) {
    next(err);
  }
});

adminAuthSuperRouter.post("/notifications/", requireAuth, requireAnyAdmin, async (req: AuthenticatedRequest, res, next) => {
  try {
    const action = String(req.body?.action || "");
    if (action === "mark_all_read") {
      await prisma.notification.updateMany({
        where: { user_id: req.user!.id, is_read: false },
        data: { is_read: true, read_at: new Date() },
      });
      res.json({ detail: "All notifications marked as read." });
      return;
    }
    if (action === "broadcast" && (await isSuperAdminUser(req.user!.id))) {
      const title = String(req.body?.title || "").trim();
      const message = String(req.body?.message || "").trim();
      const moduleCode = req.body?.module_code ? String(req.body.module_code) : null;
      if (!title || !message) throw new HttpError(400, "Title and message are required.");
      await notifyAdmins({ title, message, category: "announcement", moduleCode });
      await logAdminActivity({
        actorId: req.user!.id,
        moduleCode: moduleCode || "global",
        action: "notification_broadcast",
        targetType: "notification",
        description: `Broadcast notification: ${title}`,
        req,
      });
      res.json({ detail: "Notification broadcast sent." });
      return;
    }
    throw new HttpError(400, "Invalid notification action.");
  } catch (err) {
    next(err);
  }
});

// ==================== SUPER ADMIN OVERVIEW ====================
adminAuthSuperRouter.get("/super-admin/overview/", requireAuth, requireSuperAdmin, async (_req, res, next) => {
  try {
    const [
      paidAgg,
      mods,
      recentLogs,
      totalUsers,
      activeUsers,
      totalModuleAdmins,
      totalProducts,
      totalClassifieds,
      totalB2B,
      totalJobs,
      totalMatrimony,
      totalProviders,
      totalCourses,
      openReports,
      openTickets,
    ] = await Promise.all([
      prisma.payment.aggregate({ where: { status: "paid" }, _sum: { amount: true } }),
      prisma.platformModule.findMany({ orderBy: { sort_order: "asc" } }),
      prisma.adminActivityLog.findMany({
        include: { admin_user: { select: { full_name: true } } },
        orderBy: { created_at: "desc" },
        take: 10,
      }),
      prisma.user.count({ where: { is_deleted: false } }),
      prisma.user.count({ where: { is_active: true, is_suspended: false, is_deleted: false } }),
      prisma.adminProfile.count({ where: { is_super_admin: false, is_active: true } }),
      prisma.product.count(),
      prisma.classifiedAd.count(),
      prisma.businessProfile.count(),
      prisma.job.count(),
      prisma.matrimonyProfile.count(),
      prisma.serviceProvider.count(),
      prisma.course.count(),
      prisma.report.count({ where: { status: "open" } }),
      prisma.supportTicket.count({ where: { status: "open" } }),
    ]);

    let totalPending = 0;
    const modulesData = [];
    for (const mod of mods) {
      const st = await moduleLiveStats(mod.code);
      totalPending += st.pending_approvals;
      const assigns = await prisma.adminModuleAssignment.findMany({
        where: { module_id: mod.id, is_active: true },
        include: { admin_profile: { include: { user: { select: { full_name: true } } } } },
      });
      modulesData.push({
        id: Number(mod.id),
        code: mod.code,
        name: mod.name,
        description: mod.description,
        admin_route: mod.admin_route,
        is_active: mod.is_active,
        commission_rate: String(mod.commission_rate),
        assigned_admins: assigns.map((a) => a.admin_profile.user.full_name),
        ...st,
      });
    }

    const now = new Date();
    const userGrowth = [];
    for (let i = 5; i >= 0; i--) {
      const start = new Date(now.getTime() - 30 * i * 86400_000);
      start.setUTCDate(1);
      start.setUTCHours(0, 0, 0, 0);
      const end = new Date(start.getTime() + 30 * 86400_000);
      const cnt = await prisma.user.count({ where: { created_at: { lt: end }, is_deleted: false } });
      userGrowth.push({ label: start.toLocaleString("en-US", { month: "short", timeZone: "UTC" }), count: cnt });
    }

    res.json({
      kpis: {
        total_users: totalUsers,
        active_users: activeUsers,
        total_module_admins: totalModuleAdmins,
        total_products: totalProducts,
        total_classifieds: totalClassifieds,
        total_b2b_businesses: totalB2B,
        total_job_postings: totalJobs,
        total_matrimony_profiles: totalMatrimony,
        total_service_providers: totalProviders,
        total_courses: totalCourses,
        total_revenue: String(paidAgg._sum.amount ?? 0),
        pending_approvals: totalPending,
        open_reports: openReports,
        open_tickets: openTickets,
      },
      modules: modulesData,
      recent_activity: recentLogs.map((l) => ({
        id: Number(l.id),
        actor_name: l.admin_user?.full_name ?? "System",
        module_code: l.module_code,
        action: l.action,
        description: l.description,
        created_at: l.created_at.toISOString(),
      })),
      user_growth: userGrowth,
    });
  } catch (err) {
    next(err);
  }
});

// ==================== SUPER ADMIN: MODULES ====================
adminAuthSuperRouter.get("/super-admin/modules/", requireAuth, requireSuperAdmin, async (_req, res, next) => {
  try {
    const mods = await prisma.platformModule.findMany({ orderBy: { sort_order: "asc" } });
    const data = [];
    for (const mod of mods) {
      const st = await moduleLiveStats(mod.code);
      const assigns = await prisma.adminModuleAssignment.findMany({
        where: { module_id: mod.id, is_active: true },
        include: { admin_profile: { include: { user: { select: { full_name: true, email: true } } } } },
      });
      data.push({
        id: Number(mod.id),
        code: mod.code,
        name: mod.name,
        description: mod.description,
        admin_route: mod.admin_route,
        role_code: mod.role_code,
        is_active: mod.is_active,
        commission_rate: String(mod.commission_rate),
        assigned_admins: assigns.map((a) => ({
          admin_profile_id: Number(a.admin_profile_id),
          name: a.admin_profile.user.full_name,
          email: a.admin_profile.user.email,
        })),
        ...st,
      });
    }
    res.json({ results: data });
  } catch (err) {
    next(err);
  }
});

adminAuthSuperRouter.patch("/super-admin/modules/:code/", requireAuth, requireSuperAdmin, async (req: AuthenticatedRequest, res, next) => {
  try {
    const code = String(req.params.code);
    const mod = await prisma.platformModule.findUnique({ where: { code } });
    if (!mod) throw new HttpError(404, "Module not found.");
    const data: Record<string, unknown> = {};
    if (req.body?.is_active !== undefined) data.is_active = Boolean(req.body.is_active);
    if (req.body?.commission_rate !== undefined) {
      const rate = Number(req.body.commission_rate);
      if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
        throw new HttpError(400, "commission_rate must be between 0 and 100.");
      }
      data.commission_rate = rate;
    }
    if (req.body?.description !== undefined) data.description = String(req.body.description);

    const updated = await prisma.platformModule.update({ where: { id: mod.id }, data });
    await logAdminActivity({
      actorId: req.user!.id,
      moduleCode: updated.code,
      action: "module_updated",
      targetType: "module",
      targetId: updated.id,
      description: `Updated ${updated.name} (active=${updated.is_active}, commission=${updated.commission_rate}%)`,
      req,
    });
    res.json({ code: updated.code, is_active: updated.is_active, commission_rate: String(updated.commission_rate) });
  } catch (err) {
    next(err);
  }
});

// ==================== SUPER ADMIN: ADMINS CRUD ====================
adminAuthSuperRouter.get("/super-admin/admins/", requireAuth, requireSuperAdmin, async (req, res, next) => {
  try {
    const search = String(req.query.search || "").trim();
    const profiles = await prisma.adminProfile.findMany({
      where: search
        ? {
            OR: [
              { admin_code: { contains: search } },
              { user: { full_name: { contains: search } } },
              { user: { email: { contains: search } } },
            ],
          }
        : {},
      include: {
        user: true,
        assignments: {
          include: {
            module: true,
            admin_module_assignments_permissions_links: { include: { toRef: true } },
          },
        },
      },
      orderBy: { created_at: "desc" },
    });

    const results = [];
    for (const ap of profiles) {
      const activityCount = await prisma.adminActivityLog.count({ where: { admin_user_id: ap.user_id } });
      results.push({
        id: Number(ap.id),
        user_id: Number(ap.user_id),
        admin_code: ap.admin_code,
        full_name: ap.user.full_name,
        email: ap.user.email,
        mobile: ap.user.mobile,
        title: ap.title,
        department: ap.department,
        is_super_admin: ap.is_super_admin,
        is_active: ap.is_active && ap.user.is_active,
        last_login_at: ap.last_login_at ? ap.last_login_at.toISOString() : null,
        assignments: ap.assignments.map((a) => ({
          id: Number(a.id),
          module_code: a.module.code,
          module_name: a.module.name,
          is_active: a.is_active,
          permissions: a.admin_module_assignments_permissions_links.map((l) => l.toRef.code),
        })),
        activity_count: activityCount,
        created_at: ap.created_at.toISOString(),
      });
    }

    const [perms, modules] = await Promise.all([
      prisma.adminPermission.findMany({ select: { id: true, code: true, name: true, description: true } }),
      prisma.platformModule.findMany({ select: { id: true, code: true, name: true }, orderBy: { sort_order: "asc" } }),
    ]);
    res.json({ results, permissions: perms, modules });
  } catch (err) {
    next(err);
  }
});

adminAuthSuperRouter.post("/super-admin/admins/", requireAuth, requireSuperAdmin, async (req: AuthenticatedRequest, res, next) => {
  try {
    const fullName = String(req.body?.full_name || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const mobile = String(req.body?.mobile || "").replace(/\D/g, "").slice(-10);
    const password = String(req.body?.password || "");
    const title = String(req.body?.title || "Module Administrator").trim();
    const department = String(req.body?.department || "").trim();
    const moduleCode = String(req.body?.module_code || "").trim();
    const permCodes: string[] = Array.isArray(req.body?.permissions)
      ? req.body.permissions.map(String)
      : ["view", "create", "edit", "approve", "reject", "delete"];

    if (!fullName || !email || mobile.length !== 10 || password.length < 8) {
      throw new HttpError(400, "Full name, valid email, 10-digit mobile, and password (min 8 chars) are required.");
    }
    const existing = await prisma.user.findFirst({ where: { OR: [{ email }, { mobile }] } });
    if (existing) {
      throw new HttpError(400, existing.email === email ? "An account with this email already exists." : "An account with this mobile already exists.");
    }
    const mod = await prisma.platformModule.findUnique({ where: { code: moduleCode } });
    if (!mod) throw new HttpError(404, "Module not found.");

    const pwHash = await hashPassword(password);
    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          mobile,
          full_name: fullName,
          password: pwHash,
          is_active: true,
          is_staff: true,
          is_superuser: false,
          email_verified: true,
          mobile_verified: true,
          is_verified: true,
          is_suspended: false,
          is_deleted: false,
          suspension_reason: "",
        },
      });
      await tx.userProfile.create({
        data: { user_id: user.id, avatar_url: "", bio: "", gender: "", city: "", state: "", pincode: "", preferred_language: "en" },
      });
      const roleCode = MODULE_ROLE_MAP[mod.code] || `${mod.code}_admin`;
      const role = await tx.role.upsert({
        where: { code: roleCode },
        update: {},
        create: { code: roleCode, name: `${mod.name} Admin`, description: "", requires_verification: true },
      });
      await tx.userRole.upsert({
        where: { user_id_role_id: { user_id: user.id, role_id: role.id } },
        update: { status: "approved", approved_by_id: req.user!.id, approved_at: new Date() },
        create: {
          user_id: user.id,
          role_id: role.id,
          status: "approved",
          notes: "",
          approved_by_id: req.user!.id,
          approved_at: new Date(),
        },
      });
      const code = `AD-${mod.code.slice(0, 3).toUpperCase()}-${String(user.id).padStart(4, "0")}`;
      const ap = await tx.adminProfile.create({
        data: {
          user_id: user.id,
          admin_code: code,
          title,
          department: department || mod.name,
          is_super_admin: false,
          is_active: true,
          created_by_id: req.user!.id,
        },
      });
      const assign = await tx.adminModuleAssignment.create({
        data: { admin_profile_id: ap.id, module_id: mod.id, is_active: true, assigned_by_id: req.user!.id },
      });
      const perms = await tx.adminPermission.findMany({ where: { code: { in: permCodes } } });
      if (perms.length > 0) {
        await tx.adminModuleAssignmentsPermissions.createMany({
          data: perms.map((p) => ({ adminmoduleassignment_id: assign.id, adminpermission_id: p.id })),
          skipDuplicates: true,
        });
      }
      return { ap, code };
    });

    await notifyAdmins({
      title: `New Module Admin Created: ${fullName}`,
      message: `Assigned to ${mod.name} (${created.code}).`,
      category: "admin",
      link: "/super-admin/admins",
      moduleCode: mod.code,
    });
    await logAdminActivity({
      actorId: req.user!.id,
      moduleCode: mod.code,
      action: "admin_created",
      targetType: "admin",
      targetId: created.ap.id,
      description: `Created module admin ${fullName} (${email}) for ${mod.name}`,
      metadata: { permissions: permCodes },
      req,
    });
    res.status(201).json({ id: Number(created.ap.id), admin_code: created.code, email });
  } catch (err) {
    next(err);
  }
});

adminAuthSuperRouter.patch("/super-admin/admins/:pk/", requireAuth, requireSuperAdmin, async (req: AuthenticatedRequest, res, next) => {
  try {
    const pk = BigInt(String(req.params.pk));
    const ap = await prisma.adminProfile.findUnique({
      where: { id: pk },
      include: { user: true, assignments: true },
    });
    if (!ap) throw new HttpError(404, "Admin not found.");
    if (ap.is_super_admin && req.body?.is_active === false) {
      throw new HttpError(400, "Cannot deactivate the Super Admin account.");
    }

    if (req.body?.full_name !== undefined) {
      await prisma.user.update({ where: { id: ap.user_id }, data: { full_name: String(req.body.full_name).trim() } });
    }
    const activeFlag = req.body?.is_active !== undefined ? Boolean(req.body.is_active) : undefined;
    if (activeFlag !== undefined) {
      await prisma.user.update({ where: { id: ap.user_id }, data: { is_active: activeFlag } });
      if (!activeFlag) await revokeAllTokens(ap.user_id);
    }
    await prisma.adminProfile.update({
      where: { id: pk },
      data: {
        ...(req.body?.title !== undefined ? { title: String(req.body.title).trim() } : {}),
        ...(req.body?.department !== undefined ? { department: String(req.body.department).trim() } : {}),
        ...(activeFlag !== undefined ? { is_active: activeFlag } : {}),
      },
    });

    if (req.body?.module_code && !ap.is_super_admin) {
      const mod = await prisma.platformModule.findUnique({ where: { code: String(req.body.module_code) } });
      if (!mod) throw new HttpError(404, "Module not found.");
      await prisma.adminModuleAssignment.deleteMany({ where: { admin_profile_id: ap.id, module_id: { not: mod.id } } });
      const targetRoleCode = MODULE_ROLE_MAP[mod.code];
      await prisma.userRole.updateMany({
        where: { user_id: ap.user_id, role: { code: { in: Object.values(MODULE_ROLE_MAP), not: targetRoleCode } } },
        data: { status: "revoked" },
      });
      const role = await prisma.role.upsert({
        where: { code: targetRoleCode },
        update: {},
        create: { code: targetRoleCode, name: `${mod.name} Admin`, description: "", requires_verification: true },
      });
      await prisma.userRole.upsert({
        where: { user_id_role_id: { user_id: ap.user_id, role_id: role.id } },
        update: { status: "approved", approved_by_id: req.user!.id, approved_at: new Date() },
        create: { user_id: ap.user_id, role_id: role.id, status: "approved", notes: "", approved_by_id: req.user!.id, approved_at: new Date() },
      });
      const assign = await prisma.adminModuleAssignment.upsert({
        where: { admin_profile_id_module_id: { admin_profile_id: ap.id, module_id: mod.id } },
        update: { is_active: true, assigned_by_id: req.user!.id },
        create: { admin_profile_id: ap.id, module_id: mod.id, is_active: true, assigned_by_id: req.user!.id },
      });
      if (Array.isArray(req.body?.permissions)) {
        await prisma.adminModuleAssignmentsPermissions.deleteMany({ where: { adminmoduleassignment_id: assign.id } });
        const perms = await prisma.adminPermission.findMany({ where: { code: { in: req.body.permissions.map(String) } } });
        if (perms.length > 0) {
          await prisma.adminModuleAssignmentsPermissions.createMany({
            data: perms.map((p) => ({ adminmoduleassignment_id: assign.id, adminpermission_id: p.id })),
            skipDuplicates: true,
          });
        }
      }
    } else if (Array.isArray(req.body?.permissions)) {
      const assign = ap.assignments.find((a) => a.is_active);
      if (assign) {
        await prisma.adminModuleAssignmentsPermissions.deleteMany({ where: { adminmoduleassignment_id: assign.id } });
        const perms = await prisma.adminPermission.findMany({ where: { code: { in: req.body.permissions.map(String) } } });
        if (perms.length > 0) {
          await prisma.adminModuleAssignmentsPermissions.createMany({
            data: perms.map((p) => ({ adminmoduleassignment_id: assign.id, adminpermission_id: p.id })),
            skipDuplicates: true,
          });
        }
      }
    }

    const safeMeta = { ...(req.body || {}) };
    delete safeMeta.password;
    await logAdminActivity({
      actorId: req.user!.id,
      moduleCode: "global",
      action: "admin_updated",
      targetType: "admin",
      targetId: ap.id,
      description: `Updated admin ${ap.user.full_name}`,
      metadata: safeMeta,
      req,
    });
    res.json({ id: Number(ap.id), is_active: activeFlag ?? ap.is_active, detail: "Admin updated." });
  } catch (err) {
    next(err);
  }
});

adminAuthSuperRouter.delete("/super-admin/admins/:pk/", requireAuth, requireSuperAdmin, async (req: AuthenticatedRequest, res, next) => {
  try {
    const pk = BigInt(String(req.params.pk));
    const ap = await prisma.adminProfile.findUnique({ where: { id: pk }, include: { user: true } });
    if (!ap) throw new HttpError(404, "Admin not found.");
    if (ap.is_super_admin) throw new HttpError(400, "Cannot remove Super Admin access.");

    await prisma.userRole.updateMany({
      where: { user_id: ap.user_id, role: { code: { in: Object.values(MODULE_ROLE_MAP) } } },
      data: { status: "revoked" },
    });
    await prisma.user.update({ where: { id: ap.user_id }, data: { is_staff: false } });
    await prisma.adminProfile.delete({ where: { id: pk } });
    await revokeAllTokens(ap.user_id);

    await logAdminActivity({
      actorId: req.user!.id,
      moduleCode: "global",
      action: "admin_removed",
      targetType: "admin",
      targetId: pk,
      description: `Removed admin access for ${ap.user.full_name}`,
      req,
    });
    res.json({ detail: `Admin access removed for ${ap.user.full_name}.` });
  } catch (err) {
    next(err);
  }
});

adminAuthSuperRouter.post("/super-admin/admins/:pk/reset-password/", requireAuth, requireSuperAdmin, async (req: AuthenticatedRequest, res, next) => {
  try {
    const pk = BigInt(String(req.params.pk));
    const newPw = String(req.body?.new_password || "");
    if (newPw.length < 8) throw new HttpError(400, "Password must be at least 8 characters.");
    const ap = await prisma.adminProfile.findUnique({ where: { id: pk }, include: { user: true } });
    if (!ap) throw new HttpError(404, "Admin not found.");
    const pwHash = await hashPassword(newPw);
    await prisma.user.update({ where: { id: ap.user_id }, data: { password: pwHash } });
    await revokeAllTokens(ap.user_id);
    await logAdminActivity({
      actorId: req.user!.id,
      moduleCode: "global",
      action: "admin_password_reset",
      targetType: "admin",
      targetId: ap.id,
      description: `Reset password for admin ${ap.user.email}`,
      req,
    });
    res.json({ detail: `Password reset successfully for ${ap.user.email}.` });
  } catch (err) {
    next(err);
  }
});

// ==================== SUPER ADMIN: GLOBAL USERS ====================
adminAuthSuperRouter.get("/super-admin/users/", requireAuth, requireSuperAdmin, async (req, res, next) => {
  try {
    const search = String(req.query.search || "").trim();
    const statusF = String(req.query.status || "all").trim();
    const where: Record<string, unknown> = { is_deleted: false };
    if (search) {
      where.OR = [
        { full_name: { contains: search } },
        { email: { contains: search } },
        { mobile: { contains: search } },
      ];
    }
    if (statusF === "active") {
      where.is_active = true;
      where.is_suspended = false;
    } else if (statusF === "suspended") {
      where.is_suspended = true;
    } else if (statusF === "verified") {
      where.is_verified = true;
    }

    const { page, pageSize, skip } = parsePagination(req.query as Record<string, unknown>);
    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        include: {
          profile: { select: { city: true } },
          user_roles: { where: { status: "approved" }, include: { role: { select: { code: true } } } },
        },
        orderBy: { created_at: "desc" },
        skip,
        take: pageSize,
      }),
    ]);

    res.json({
      results: users.map((u) => ({
        id: Number(u.id),
        full_name: u.full_name,
        email: u.email,
        mobile: u.mobile,
        city: u.profile?.city ?? "",
        is_verified: u.is_verified,
        is_suspended: u.is_suspended,
        is_active: u.is_active,
        roles: u.user_roles.map((r) => r.role.code),
        created_at: u.created_at.toISOString(),
      })),
      meta: { page, page_size: pageSize, total, total_pages: Math.max(1, Math.ceil(total / pageSize)) },
    });
  } catch (err) {
    next(err);
  }
});

adminAuthSuperRouter.post("/super-admin/users/:pk/action/", requireAuth, requireSuperAdmin, async (req: AuthenticatedRequest, res, next) => {
  try {
    const pk = BigInt(String(req.params.pk));
    const action = String(req.body?.action || "");
    const reason = String(req.body?.reason || "").trim();
    const target = await prisma.user.findUnique({ where: { id: pk } });
    if (!target) throw new HttpError(404, "User not found.");
    if (target.id === req.user!.id && (action === "suspend" || action === "delete")) {
      throw new HttpError(400, "You cannot suspend or delete your own Super Admin account.");
    }

    if (action === "suspend") {
      await prisma.user.update({ where: { id: pk }, data: { is_suspended: true, suspension_reason: reason || "Suspended by Super Admin" } });
      await revokeAllTokens(pk);
    } else if (action === "restore") {
      await prisma.user.update({ where: { id: pk }, data: { is_suspended: false, is_active: true, suspension_reason: "" } });
    } else if (action === "verify") {
      await prisma.user.update({ where: { id: pk }, data: { is_verified: true, email_verified: true } });
    } else if (action === "delete") {
      await prisma.user.update({ where: { id: pk }, data: { is_deleted: true, is_active: false, deleted_at: new Date() } });
      await revokeAllTokens(pk);
    } else {
      throw new HttpError(400, "Invalid user action.");
    }

    await logAdminActivity({
      actorId: req.user!.id,
      moduleCode: "global",
      action: `user_${action}`,
      targetType: "user",
      targetId: pk,
      description: `${action} user ${target.email}` + (reason ? ` — ${reason}` : ""),
      req,
    });
    res.json({ detail: `User ${action} completed.` });
  } catch (err) {
    next(err);
  }
});

// ==================== SUPER ADMIN: ANALYTICS & CSV EXPORT ====================
adminAuthSuperRouter.get("/super-admin/analytics/", requireAuth, requireSuperAdmin, async (_req, res, next) => {
  try {
    const [mods, payGroups, actGroups, orders, bookings, apps, enrollments, payments, paidAgg] = await Promise.all([
      prisma.platformModule.findMany({ orderBy: { sort_order: "asc" } }),
      prisma.payment.groupBy({ by: ["module"], where: { status: "paid" }, _count: { id: true }, _sum: { amount: true } }),
      prisma.adminActivityLog.groupBy({ by: ["action"], _count: { id: true }, orderBy: { _count: { id: "desc" } }, take: 8 }),
      prisma.order.count(),
      prisma.serviceBooking.count(),
      prisma.jobApplication.count(),
      prisma.enrollment.count(),
      prisma.payment.count(),
      prisma.payment.aggregate({ where: { status: "paid" }, _sum: { amount: true } }),
    ]);

    const moduleBreakdown = [];
    for (const mod of mods) {
      moduleBreakdown.push({ code: mod.code, name: mod.name, ...(await moduleLiveStats(mod.code)) });
    }
    res.json({
      modules: moduleBreakdown,
      payments_by_module: payGroups.map((g) => ({ module: g.module, count: g._count.id, revenue: Number(g._sum.amount ?? 0) })),
      activity_by_action: actGroups.map((a) => ({ action: a.action, count: a._count.id })),
      totals: {
        orders,
        bookings,
        applications: apps,
        enrollments,
        payments,
        revenue_inr: String(paidAgg._sum.amount ?? 0),
      },
    });
  } catch (err) {
    next(err);
  }
});

adminAuthSuperRouter.get("/super-admin/export/:dataset/", requireAuth, requireSuperAdmin, async (req: AuthenticatedRequest, res, next) => {
  try {
    const dataset = String(req.params.dataset);
    const lines: string[] = [];
    const pushRow = (cols: unknown[]) => lines.push(cols.map(csvEscape).join(","));

    if (dataset === "users") {
      pushRow(["ID", "Full Name", "Email", "Mobile", "Verified", "Suspended", "Created At"]);
      const rows = await prisma.user.findMany({ where: { is_deleted: false } });
      rows.forEach((u) => pushRow([u.id, u.full_name, u.email, u.mobile, u.is_verified, u.is_suspended, u.created_at.toISOString()]));
    } else if (dataset === "products") {
      pushRow(["ID", "Title", "Seller", "Price", "Stock", "City", "Status"]);
      const rows = await prisma.product.findMany({ include: { seller: { select: { store_name: true } } } });
      rows.forEach((p) => pushRow([p.id, p.title, p.seller.store_name, p.price, p.stock_quantity, p.city, p.status]));
    } else if (dataset === "classifieds") {
      pushRow(["ID", "Title", "Category", "Price", "Condition", "Location", "Seller", "Status"]);
      const rows = await prisma.classifiedAd.findMany({ include: { category: { select: { name: true } } } });
      rows.forEach((a) => pushRow([a.id, a.title, a.category.name, a.price, a.condition, a.location, a.seller_name, a.status]));
    } else if (dataset === "jobs") {
      pushRow(["ID", "Title", "Company", "City", "Min CTC", "Max CTC", "Status"]);
      const rows = await prisma.job.findMany({ include: { employer: { select: { company_name: true } } } });
      rows.forEach((j) => pushRow([j.id, j.title, j.employer.company_name, j.city, j.salary_min_inr, j.salary_max_inr, j.status]));
    } else if (dataset === "activity-logs") {
      pushRow(["ID", "Admin", "Module", "Action", "Description", "IP", "Created At"]);
      const rows = await prisma.adminActivityLog.findMany({ include: { admin_user: { select: { email: true } } } });
      rows.forEach((l) => pushRow([l.id, l.admin_user?.email ?? "system", l.module_code, l.action, l.description, l.ip_address ?? "", l.created_at.toISOString()]));
    } else if (dataset === "payments") {
      pushRow(["ID", "Reference", "Module", "Amount", "Status", "Gateway", "Created At"]);
      const rows = await prisma.payment.findMany();
      rows.forEach((p) => pushRow([p.id, p.order_reference, p.module, p.amount, p.status, p.gateway, p.created_at.toISOString()]));
    } else if (dataset === "businesses") {
      pushRow(["ID", "Company", "Type", "Industry", "City", "GST", "Verified", "Status"]);
      const rows = await prisma.businessProfile.findMany();
      rows.forEach((b) => pushRow([b.id, b.company_name, b.business_type, b.industry, b.city, b.gst_number, b.is_verified, b.status]));
    } else if (dataset === "matrimony") {
      pushRow(["ID", "Profile Code", "Display Name", "Gender", "Age", "City", "Verified", "Status"]);
      const rows = await prisma.matrimonyProfile.findMany();
      rows.forEach((mp) => pushRow([mp.id, mp.profile_code, mp.display_name, mp.gender, mp.age, mp.city, mp.is_verified, mp.status]));
    } else if (dataset === "services") {
      pushRow(["ID", "Title", "Provider", "Price", "City", "Rating", "Status"]);
      const rows = await prisma.service.findMany({ include: { provider: { select: { business_name: true } } } });
      rows.forEach((s) => pushRow([s.id, s.title, s.provider.business_name, s.base_price, s.city, s.rating_avg, s.status]));
    } else if (dataset === "courses") {
      pushRow(["ID", "Title", "Instructor", "Price", "Level", "Enrollments", "Status"]);
      const rows = await prisma.course.findMany({
        include: { instructor: { select: { display_name: true } }, _count: { select: { enrollments: true } } },
      });
      rows.forEach((c) => pushRow([c.id, c.title, c.instructor.display_name, c.price, c.level, c._count.enrollments, c.status]));
    } else {
      throw new HttpError(400, "Unknown export dataset.");
    }

    await logAdminActivity({
      actorId: req.user!.id,
      moduleCode: "global",
      action: "report_exported",
      targetType: "csv",
      description: `Exported CSV report: ${dataset}`,
      req,
    });
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="dealbay-${dataset.replace(/[^a-z0-9-]/gi, "")}.csv"`);
    res.send(lines.join("\n"));
  } catch (err) {
    next(err);
  }
});

// ==================== SUPER ADMIN: SETTINGS, BANNERS, PLANS, REPORTS, LOGS ====================
adminAuthSuperRouter.get("/super-admin/settings/", requireAuth, requireSuperAdmin, async (_req, res, next) => {
  try {
    const rows = await prisma.platformSetting.findMany({
      select: { id: true, key: true, category: true, value: true, description: true, updated_at: true },
      orderBy: { key: "asc" },
    });
    res.json({ results: rows });
  } catch (err) {
    next(err);
  }
});

adminAuthSuperRouter.patch("/super-admin/settings/", requireAuth, requireSuperAdmin, async (req: AuthenticatedRequest, res, next) => {
  try {
    const updates = req.body?.settings;
    if (!Array.isArray(updates)) throw new HttpError(400, "settings must be a list of {key, value}.");
    for (const item of updates) {
      const key = String(item?.key || "").trim();
      if (!key) continue;
      await prisma.platformSetting.upsert({
        where: { key },
        update: {
          category: String(item.category || "general"),
          value: (item.value ?? {}) as never,
          description: String(item.description || ""),
          updated_by_id: req.user!.id,
        },
        create: {
          key,
          category: String(item.category || "general"),
          value: (item.value ?? {}) as never,
          description: String(item.description || ""),
          updated_by_id: req.user!.id,
        },
      });
    }
    await logAdminActivity({
      actorId: req.user!.id,
      moduleCode: "global",
      action: "settings_updated",
      targetType: "platform_setting",
      description: `Updated ${updates.length} platform setting(s)`,
      req,
    });
    res.json({ detail: "Platform settings saved." });
  } catch (err) {
    next(err);
  }
});

adminAuthSuperRouter.get("/super-admin/banners/", requireAuth, requireSuperAdmin, async (_req, res, next) => {
  try {
    const ads = await prisma.advertisement.findMany({ orderBy: { created_at: "desc" } });
    res.json({
      results: ads.map((ad) => ({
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
        created_at: ad.created_at.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

adminAuthSuperRouter.post("/super-admin/banners/", requireAuth, requireSuperAdmin, async (req: AuthenticatedRequest, res, next) => {
  try {
    const ad = await prisma.advertisement.create({
      data: {
        title: String(req.body?.title || "").trim(),
        subtitle: String(req.body?.subtitle || "").trim(),
        badge_text: String(req.body?.badge_text || "").trim(),
        cta_label: String(req.body?.cta_label || "Explore Now").trim(),
        image_url: String(req.body?.image_url || "/images/banners/hero-slide-1.jpg").trim(),
        target_url: String(req.body?.target_url || "/").trim(),
        placement: String(req.body?.placement || "homepage_banner"),
        module: String(req.body?.module || "all"),
        status: "published",
        created_by_id: req.user!.id,
      },
    });
    cache.delete("dealbay:homepage:aggregate");
    await logAdminActivity({
      actorId: req.user!.id,
      moduleCode: "global",
      action: "banner_created",
      targetType: "advertisement",
      targetId: ad.id,
      description: `Created banner: ${ad.title}`,
      req,
    });
    res.status(201).json({ id: Number(ad.id), title: ad.title });
  } catch (err) {
    next(err);
  }
});

adminAuthSuperRouter.delete("/super-admin/banners/", requireAuth, requireSuperAdmin, async (req: AuthenticatedRequest, res, next) => {
  try {
    const idRaw = req.query.id || req.body?.id;
    if (!idRaw) throw new HttpError(400, "Banner id is required.");
    const id = BigInt(String(idRaw));
    const ad = await prisma.advertisement.findUnique({ where: { id } });
    if (!ad) throw new HttpError(404, "Banner not found.");
    await prisma.advertisement.delete({ where: { id } });
    cache.delete("dealbay:homepage:aggregate");
    await logAdminActivity({
      actorId: req.user!.id,
      moduleCode: "global",
      action: "banner_deleted",
      targetType: "advertisement",
      targetId: id,
      description: `Deleted banner: ${ad.title}`,
      req,
    });
    res.json({ detail: "Banner deleted." });
  } catch (err) {
    next(err);
  }
});

adminAuthSuperRouter.get("/super-admin/plans/", requireAuth, requireSuperAdmin, async (_req, res, next) => {
  try {
    const plans = await prisma.subscriptionPlan.findMany({
      select: { id: true, name: true, code: true, module: true, billing_cycle: true, price_inr: true, features: true, max_listings: true, is_active: true },
      orderBy: { created_at: "desc" },
    });
    res.json({ results: plans });
  } catch (err) {
    next(err);
  }
});

adminAuthSuperRouter.post("/super-admin/plans/", requireAuth, requireSuperAdmin, async (req: AuthenticatedRequest, res, next) => {
  try {
    const name = String(req.body?.name || "").trim();
    const code = String(req.body?.code || name.toLowerCase().replace(/\s+/g, "_")).trim();
    if (!name || !code) throw new HttpError(400, "name and code are required.");
    const plan = await prisma.subscriptionPlan.create({
      data: {
        name,
        code,
        module: String(req.body?.module || "global"),
        billing_cycle: String(req.body?.billing_cycle || "monthly"),
        price_inr: Number(req.body?.price_inr || 0),
        max_listings: Number.parseInt(String(req.body?.max_listings || 20), 10) || 20,
        features: (Array.isArray(req.body?.features) ? req.body.features : []) as never,
        is_active: true,
      },
    });
    await logAdminActivity({
      actorId: req.user!.id,
      moduleCode: plan.module,
      action: "plan_created",
      targetType: "subscription",
      targetId: plan.id,
      description: `Created subscription plan: ${plan.name}`,
      req,
    });
    res.status(201).json({ id: Number(plan.id), name: plan.name });
  } catch (err) {
    next(err);
  }
});

adminAuthSuperRouter.patch("/super-admin/plans/", requireAuth, requireSuperAdmin, async (req: AuthenticatedRequest, res, next) => {
  try {
    const id = BigInt(String(req.body?.id));
    const plan = await prisma.subscriptionPlan.findUnique({ where: { id } });
    if (!plan) throw new HttpError(404, "Plan not found.");
    const updated = await prisma.subscriptionPlan.update({
      where: { id },
      data: {
        ...(req.body?.is_active !== undefined ? { is_active: Boolean(req.body.is_active) } : {}),
        ...(req.body?.price_inr !== undefined ? { price_inr: Number(req.body.price_inr) } : {}),
      },
    });
    await logAdminActivity({
      actorId: req.user!.id,
      moduleCode: updated.module,
      action: "plan_updated",
      targetType: "subscription",
      targetId: updated.id,
      description: `Updated plan: ${updated.name}`,
      req,
    });
    res.json({ detail: "Plan updated." });
  } catch (err) {
    next(err);
  }
});

adminAuthSuperRouter.get("/super-admin/reports/", requireAuth, requireSuperAdmin, async (_req, res, next) => {
  try {
    const [reports, tickets] = await Promise.all([
      prisma.report.findMany({ include: { reporter: { select: { full_name: true } } }, orderBy: { created_at: "desc" }, take: 100 }),
      prisma.supportTicket.findMany({ include: { user: { select: { full_name: true } } }, orderBy: { created_at: "desc" }, take: 100 }),
    ]);
    res.json({
      reports: reports.map((r) => ({
        id: Number(r.id),
        kind: "report",
        module: r.module,
        reporter: r.reporter.full_name,
        target_type: r.target_type,
        target_id: Number(r.target_id),
        reason: r.reason,
        details: r.details,
        status: r.status,
        created_at: r.created_at.toISOString(),
      })),
      complaints: tickets.map((t) => ({
        id: Number(t.id),
        kind: "complaint",
        module: t.module,
        reporter: t.user.full_name,
        subject: t.subject,
        message: t.message,
        priority: t.priority,
        status: t.status,
        admin_reply: t.admin_reply,
        created_at: t.created_at.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

adminAuthSuperRouter.post("/super-admin/reports/", requireAuth, requireSuperAdmin, async (req: AuthenticatedRequest, res, next) => {
  try {
    const kind = String(req.body?.kind || "");
    const pk = BigInt(String(req.body?.id));
    const note = String(req.body?.note || "Resolved by Super Admin");
    if (kind === "report") {
      const r = await prisma.report.update({
        where: { id: pk },
        data: { status: "action_taken", resolution_note: note, resolved_by_id: req.user!.id },
      });
      await logAdminActivity({
        actorId: req.user!.id,
        moduleCode: r.module,
        action: "report_resolved",
        targetType: "report",
        targetId: r.id,
        description: `Resolved report #${r.id}: ${note}`,
        req,
      });
      res.json({ detail: "Report marked resolved." });
      return;
    }
    if (kind === "complaint") {
      const t = await prisma.supportTicket.update({
        where: { id: pk },
        data: { status: "resolved", admin_reply: note, assigned_to_id: req.user!.id },
      });
      await logAdminActivity({
        actorId: req.user!.id,
        moduleCode: t.module,
        action: "complaint_resolved",
        targetType: "ticket",
        targetId: t.id,
        description: `Resolved complaint #${t.id}`,
        req,
      });
      res.json({ detail: "Complaint resolved." });
      return;
    }
    throw new HttpError(400, "Invalid kind.");
  } catch (err) {
    next(err);
  }
});

adminAuthSuperRouter.get("/super-admin/activity-logs/", requireAuth, requireSuperAdmin, async (req, res, next) => {
  try {
    const mod = String(req.query.module || "").trim();
    const action = String(req.query.action || "").trim();
    const search = String(req.query.search || "").trim();
    const where: Record<string, unknown> = {};
    if (mod && mod !== "all") where.module_code = mod;
    if (action && action !== "all") where.action = action;
    if (search) {
      where.OR = [
        { description: { contains: search } },
        { admin_user: { email: { contains: search } } },
        { admin_user: { full_name: { contains: search } } },
      ];
    }

    const { page, pageSize, skip } = parsePagination(req.query as Record<string, unknown>, 20);
    const [total, logs] = await Promise.all([
      prisma.adminActivityLog.count({ where }),
      prisma.adminActivityLog.findMany({
        where,
        include: { admin_user: { select: { full_name: true, email: true } } },
        orderBy: { created_at: "desc" },
        skip,
        take: pageSize,
      }),
    ]);

    res.json({
      results: logs.map((l) => ({
        id: Number(l.id),
        actor_name: l.admin_user?.full_name ?? "System",
        actor_email: l.admin_user?.email ?? "",
        module_code: l.module_code,
        action: l.action,
        target_type: l.target_type,
        target_id: l.target_id ? Number(l.target_id) : null,
        description: l.description,
        ip_address: l.ip_address ?? "",
        created_at: l.created_at.toISOString(),
      })),
      meta: { page, page_size: pageSize, total, total_pages: Math.max(1, Math.ceil(total / pageSize)) },
    });
  } catch (err) {
    next(err);
  }
});
