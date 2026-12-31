import crypto from "node:crypto";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { env } from "../../config/env";
import { prisma } from "../../config/prisma";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../../lib/jwt";
import { sendEmail } from "../../lib/mailer";
import { hashPassword, verifyPassword } from "../../lib/password";
import { normalizeIndianMobile, serializeUserSummary } from "../../lib/serializers";
import { type AuthenticatedRequest, requireAuth } from "../../middleware/auth";
import { HttpError } from "../../middleware/errorHandler";

const authLimiter = rateLimit({
  windowMs: 60_000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { detail: "Too many authentication attempts. Please try again shortly." },
});

async function findUserByIdentifier(identifier: string) {
  const cleaned = identifier.trim();
  const mobile = normalizeIndianMobile(cleaned);
  return prisma.user.findFirst({
    where: {
      is_deleted: false,
      OR: [{ email: cleaned.toLowerCase() }, { mobile }],
    },
  });
}

async function issueTokens(userId: bigint, req: AuthenticatedRequest) {
  const access = signAccessToken(Number(userId));
  const refresh = signRefreshToken(Number(userId));
  const ip = String(req.headers["x-forwarded-for"] || req.ip || "").split(",")[0].trim() || null;
  const ua = String(req.headers["user-agent"] || "").slice(0, 250);

  await prisma.jwtOutstandingToken.create({
    data: {
      user_id: userId,
      jti: refresh.jti,
      token: refresh.token,
      created_at: new Date(),
      expires_at: refresh.expiresAt,
    },
  });
  await prisma.userSession.create({
    data: {
      user_id: userId,
      refresh_jti: refresh.jti,
      device_info: ua,
      ip_address: ip,
      last_active_at: new Date(),
      is_active: true,
    },
  });
  return { access: access.token, refresh: refresh.token };
}

async function revokeAllUserTokens(userId: bigint) {
  const outstanding = await prisma.jwtOutstandingToken.findMany({ where: { user_id: userId } });
  for (const tok of outstanding) {
    await prisma.jwtBlacklistedToken.upsert({
      where: { token_id: tok.id },
      update: {},
      create: { token_id: tok.id, blacklisted_at: new Date() },
    });
  }
  await prisma.userSession.updateMany({ where: { user_id: userId, is_active: true }, data: { is_active: false } });
}

async function createOtp(userId: bigint, verificationType: string, target: string, emailTo?: string, name?: string) {
  const otp = String(crypto.randomInt(100000, 999999));
  const codeHash = crypto.createHash("sha256").update(otp).digest("hex");
  const expiresAt = new Date(Date.now() + 15 * 60_000);
  await prisma.userVerification.create({
    data: {
      user_id: userId,
      verification_type: verificationType,
      target,
      otp_hash: codeHash,
      expires_at: expiresAt,
      attempts: 0,
    },
  });
  if (emailTo) {
    await sendEmail(
      emailTo,
      "DealBay Verification Code",
      `Hello ${name || "User"},\n\nYour DealBay verification code is: ${otp}\nThis code expires in 15 minutes.`
    ).catch(() => {});
  }
  return otp;
}

async function verifyOtp(userId: bigint, verificationType: string, otp: string): Promise<boolean> {
  const codeHash = crypto.createHash("sha256").update(otp.trim()).digest("hex");
  const record = await prisma.userVerification.findFirst({
    where: {
      user_id: userId,
      verification_type: verificationType,
      verified_at: null,
      expires_at: { gte: new Date() },
    },
    orderBy: { created_at: "desc" },
  });
  if (!record) return false;
  if (record.otp_hash !== codeHash && record.otp_hash !== otp.trim()) {
    await prisma.userVerification.update({
      where: { id: record.id },
      data: { attempts: { increment: 1 } },
    });
    return false;
  }

  await prisma.userVerification.update({ where: { id: record.id }, data: { verified_at: new Date() } });
  if (verificationType === "email") {
    await prisma.user.update({ where: { id: userId }, data: { email_verified: true, is_verified: true } });
  } else if (verificationType === "mobile") {
    await prisma.user.update({ where: { id: userId }, data: { mobile_verified: true, is_verified: true } });
  }
  return true;
}

const registerSchema = z.object({
  full_name: z.string().trim().min(2).max(150),
  email: z.string().trim().email(),
  mobile: z.string().trim().min(10).max(15),
  password: z.string().min(8),
  confirm_password: z.string().min(8),
  accept_terms: z.boolean(),
});

export const authRouter = Router();

authRouter.post("/register/", authLimiter, async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = registerSchema.parse(req.body);
    if (!parsed.accept_terms) throw new HttpError(400, "You must accept the Terms and Privacy Policy.");
    if (parsed.password !== parsed.confirm_password) throw new HttpError(400, "Passwords do not match.");
    const email = parsed.email.toLowerCase();
    const mobile = normalizeIndianMobile(parsed.mobile);
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      throw new HttpError(400, "Enter a valid 10-digit Indian mobile number.");
    }
    const existing = await prisma.user.findFirst({ where: { OR: [{ email }, { mobile }] } });
    if (existing) {
      throw new HttpError(400, existing.email === email ? "An account with this email already exists." : "An account with this mobile number already exists.");
    }

    const pwHash = await hashPassword(parsed.password);
    const user = await prisma.user.create({
      data: {
        email,
        mobile,
        full_name: parsed.full_name,
        password: pwHash,
        is_active: true,
        is_staff: false,
        is_superuser: false,
        email_verified: false,
        mobile_verified: false,
        is_verified: false,
        is_suspended: false,
        is_deleted: false,
        suspension_reason: "",
        accepted_terms_at: new Date(),
      },
    });
    await prisma.userProfile.create({
      data: {
        user_id: user.id,
        avatar_url: "",
        bio: "",
        gender: "",
        city: "",
        state: "",
        pincode: "",
        preferred_language: "en",
      },
    });
    const otp = await createOtp(user.id, "email", email, email, user.full_name);
    const tokens = await issueTokens(user.id, req);
    const payload: Record<string, unknown> = {
      message: "Registration successful. Please verify your account using the OTP sent to your email.",
      user: await serializeUserSummary(user.id),
      tokens,
    };
    if (env.NODE_ENV !== "production") payload.dev_verification_otp = otp;
    res.status(201).json(payload);
  } catch (err) {
    next(err);
  }
});

authRouter.post("/login/", authLimiter, async (req: AuthenticatedRequest, res, next) => {
  try {
    const schema = z.object({ identifier: z.string().min(1), password: z.string().min(1) });
    const { identifier, password } = schema.parse(req.body);
    const user = await findUserByIdentifier(identifier);
    if (!user) throw new HttpError(401, "Invalid email/mobile number or password.");

    const check = await verifyPassword(password, user.password);
    if (!check.valid) throw new HttpError(401, "Invalid email/mobile number or password.");
    if (!user.is_active) throw new HttpError(403, "This account has been deactivated.");
    if (user.is_suspended) throw new HttpError(403, user.suspension_reason || "Account suspended by platform moderation.");

    // Transparently upgrade legacy Django PBKDF2 hash to bcrypt on successful login
    if (check.needsUpgrade) {
      const upgraded = await hashPassword(password);
      await prisma.user.update({ where: { id: user.id }, data: { password: upgraded } });
    }

    const tokens = await issueTokens(user.id, req);
    res.json({
      message: "Login successful.",
      user: await serializeUserSummary(user.id),
      tokens,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/refresh/", authLimiter, async (req: AuthenticatedRequest, res, next) => {
  try {
    const refreshRaw = String(req.body?.refresh || "").trim();
    if (!refreshRaw) throw new HttpError(400, "refresh token is required.");
    let payload;
    try {
      payload = verifyRefreshToken(refreshRaw);
    } catch {
      throw new HttpError(401, "Token is invalid or expired.");
    }

    const stored = await prisma.jwtOutstandingToken.findFirst({
      where: { jti: payload.jti },
      include: { token_blacklist_blacklistedtoken_token_rel: true },
    });
    if (stored?.token_blacklist_blacklistedtoken_token_rel) {
      throw new HttpError(401, "Token is blacklisted.");
    }
    const user = await prisma.user.findUnique({ where: { id: BigInt(payload.user_id) } });
    if (!user || !user.is_active || user.is_deleted || user.is_suspended) {
      throw new HttpError(401, "User account is inactive.");
    }

    // Rotate & blacklist old refresh token (matching SimpleJWT ROTATE + BLACKLIST)
    if (stored) {
      await prisma.jwtBlacklistedToken.upsert({
        where: { token_id: stored.id },
        update: {},
        create: { token_id: stored.id, blacklisted_at: new Date() },
      });
    }
    await prisma.userSession.updateMany({ where: { refresh_jti: payload.jti }, data: { is_active: false } });
    const tokens = await issueTokens(user.id, req);
    res.json(tokens);
  } catch (err) {
    next(err);
  }
});

authRouter.post("/logout/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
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
        await prisma.userSession.updateMany({
          where: { user_id: req.user!.id, refresh_jti: payload.jti },
          data: { is_active: false },
        });
      } catch {
        // Ignore already-invalid refresh on logout
      }
    }
    res.json({ message: "Logged out successfully." });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/verify/", async (req, res, next) => {
  try {
    const schema = z.object({
      identifier: z.string().min(1),
      verification_type: z.enum(["email", "mobile"]).default("email"),
      otp: z.string().min(4),
    });
    const parsed = schema.parse(req.body);
    const user = await findUserByIdentifier(parsed.identifier);
    if (!user) throw new HttpError(404, "Account not found.");
    const ok = await verifyOtp(user.id, parsed.verification_type, parsed.otp);
    if (!ok) throw new HttpError(400, "Invalid or expired verification code.");
    res.json({ message: "Account verified successfully.", user: await serializeUserSummary(user.id) });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/resend-otp/", authLimiter, async (req, res, next) => {
  try {
    const schema = z.object({
      identifier: z.string().min(1),
      verification_type: z.enum(["email", "mobile"]).default("email"),
    });
    const parsed = schema.parse(req.body);
    const user = await findUserByIdentifier(parsed.identifier);
    if (!user) {
      res.json({ message: "If an account exists, a verification code has been sent." });
      return;
    }
    const otp = await createOtp(
      user.id,
      parsed.verification_type,
      parsed.verification_type === "mobile" ? user.mobile : user.email,
      user.email,
      user.full_name
    );
    const payload: Record<string, unknown> = { message: "Verification code sent." };
    if (env.NODE_ENV !== "production") payload.dev_verification_otp = otp;
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

authRouter.post("/forgot-password/", authLimiter, async (req, res, next) => {
  try {
    const { identifier } = z.object({ identifier: z.string().min(1) }).parse(req.body);
    const user = await findUserByIdentifier(identifier);
    const payload: Record<string, unknown> = {
      message: "If an account matches those details, a password reset OTP has been sent.",
    };
    if (user) {
      const otp = await createOtp(user.id, "password_reset", user.email, user.email, user.full_name);
      if (env.NODE_ENV !== "production") payload.dev_reset_otp = otp;
    }
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

authRouter.post("/reset-password/", authLimiter, async (req, res, next) => {
  try {
    const schema = z.object({
      identifier: z.string().min(1),
      otp: z.string().min(4),
      new_password: z.string().min(8),
    });
    const parsed = schema.parse(req.body);
    const user = await findUserByIdentifier(parsed.identifier);
    if (!user) throw new HttpError(404, "Account not found.");
    const ok = await verifyOtp(user.id, "password_reset", parsed.otp);
    if (!ok) throw new HttpError(400, "Invalid or expired reset OTP.");
    const pwHash = await hashPassword(parsed.new_password);
    await prisma.user.update({ where: { id: user.id }, data: { password: pwHash } });
    await revokeAllUserTokens(user.id);
    res.json({ message: "Password has been reset successfully. Please log in." });
  } catch (err) {
    next(err);
  }
});

authRouter.get("/me/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    await prisma.userProfile.upsert({
      where: { user_id: req.user!.id },
      update: {},
      create: {
        user_id: req.user!.id,
        avatar_url: "",
        bio: "",
        gender: "",
        city: "",
        state: "",
        pincode: "",
        preferred_language: "en",
      },
    });
    res.json(await serializeUserSummary(req.user!.id));
  } catch (err) {
    next(err);
  }
});

// ======================== /api/v1/users/ ========================
export const usersRouter = Router();

usersRouter.get("/profile/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    res.json(await serializeUserSummary(req.user!.id));
  } catch (err) {
    next(err);
  }
});

usersRouter.patch("/profile/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = req.body || {};
    if (typeof body.full_name === "string" && body.full_name.trim()) {
      await prisma.user.update({ where: { id: req.user!.id }, data: { full_name: body.full_name.trim() } });
    }
    await prisma.userProfile.upsert({
      where: { user_id: req.user!.id },
      update: {
        ...(body.avatar_url !== undefined ? { avatar_url: String(body.avatar_url) } : {}),
        ...(body.bio !== undefined ? { bio: String(body.bio) } : {}),
        ...(body.gender !== undefined ? { gender: String(body.gender) } : {}),
        ...(body.city !== undefined ? { city: String(body.city) } : {}),
        ...(body.state !== undefined ? { state: String(body.state) } : {}),
        ...(body.pincode !== undefined ? { pincode: String(body.pincode) } : {}),
        ...(body.preferred_language !== undefined ? { preferred_language: String(body.preferred_language) } : {}),
      },
      create: {
        user_id: req.user!.id,
        avatar_url: String(body.avatar_url || ""),
        bio: String(body.bio || ""),
        gender: String(body.gender || ""),
        city: String(body.city || ""),
        state: String(body.state || ""),
        pincode: String(body.pincode || ""),
        preferred_language: String(body.preferred_language || "en"),
      },
    });
    res.json(await serializeUserSummary(req.user!.id));
  } catch (err) {
    next(err);
  }
});

usersRouter.get("/roles/", async (_req, res, next) => {
  try {
    const roles = await prisma.role.findMany({
      where: { code: { notIn: ["admin", "moderator", "support_staff"] } },
      select: { id: true, code: true, name: true, description: true, requires_verification: true },
    });
    res.json(roles);
  } catch (err) {
    next(err);
  }
});

usersRouter.post("/roles/request/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const schema = z.object({ role_code: z.string().min(1), notes: z.string().optional().default("") });
    const parsed = schema.parse(req.body);
    const role = await prisma.role.findUnique({ where: { code: parsed.role_code } });
    if (!role) throw new HttpError(404, "Role not found.");
    const existing = await prisma.userRole.findFirst({ where: { user_id: req.user!.id, role_id: role.id } });
    if (existing && existing.status === "approved") {
      res.json({ message: `You already have the ${role.name} role.`, role: existing });
      return;
    }
    const status = role.requires_verification ? "pending" : "approved";
    const ur = await prisma.userRole.upsert({
      where: { user_id_role_id: { user_id: req.user!.id, role_id: role.id } },
      update: { status, notes: parsed.notes, approved_at: role.requires_verification ? null : new Date() },
      create: {
        user_id: req.user!.id,
        role_id: role.id,
        status,
        notes: parsed.notes,
        approved_at: role.requires_verification ? null : new Date(),
      },
    });
    res.status(201).json({
      message: role.requires_verification
        ? `${role.name} role request submitted for admin verification.`
        : `${role.name} role activated on your account.`,
      role: {
        id: Number(ur.id),
        role_code: role.code,
        role_name: role.name,
        requires_verification: role.requires_verification,
        status: ur.status,
        notes: ur.notes,
        approved_at: ur.approved_at,
        created_at: ur.created_at,
      },
    });
  } catch (err) {
    next(err);
  }
});

usersRouter.get("/sessions/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const sessions = await prisma.userSession.findMany({
      where: { user_id: req.user!.id, is_active: true },
      orderBy: { created_at: "desc" },
      take: 20,
    });
    res.json(sessions);
  } catch (err) {
    next(err);
  }
});

usersRouter.post("/change-password/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const schema = z.object({ current_password: z.string().min(1), new_password: z.string().min(8) });
    const parsed = schema.parse(req.body);
    const check = await verifyPassword(parsed.current_password, req.user!.password);
    if (!check.valid) throw new HttpError(400, "Current password is incorrect.");
    const pwHash = await hashPassword(parsed.new_password);
    await prisma.user.update({ where: { id: req.user!.id }, data: { password: pwHash } });
    await revokeAllUserTokens(req.user!.id);
    res.json({ message: "Password updated successfully." });
  } catch (err) {
    next(err);
  }
});

usersRouter.post("/deactivate/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const { password } = z.object({ password: z.string().min(1) }).parse(req.body);
    const check = await verifyPassword(password, req.user!.password);
    if (!check.valid) throw new HttpError(400, "Password confirmation failed.");
    await prisma.user.update({
      where: { id: req.user!.id },
      data: { is_active: false, is_deleted: true, deleted_at: new Date() },
    });
    await revokeAllUserTokens(req.user!.id);
    res.json({ message: "Your account has been deactivated." });
  } catch (err) {
    next(err);
  }
});

// CRUD /users/addresses/
usersRouter.get("/addresses/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    res.json(await prisma.userAddress.findMany({ where: { user_id: req.user!.id }, orderBy: { created_at: "desc" } }));
  } catch (err) {
    next(err);
  }
});

usersRouter.post("/addresses/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const b = req.body || {};
    const addr = await prisma.userAddress.create({
      data: {
        user_id: req.user!.id,
        label: String(b.label || "Home"),
        full_name: String(b.full_name || req.user!.full_name),
        phone: String(b.phone || req.user!.mobile),
        address_line1: String(b.address_line1 || b.line1 || ""),
        address_line2: String(b.address_line2 || b.line2 || ""),
        landmark: String(b.landmark || ""),
        city: String(b.city || ""),
        state: String(b.state || ""),
        pincode: String(b.pincode || ""),
        is_default: Boolean(b.is_default),
      },
    });
    res.status(201).json(addr);
  } catch (err) {
    next(err);
  }
});

usersRouter.delete("/addresses/:id/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    await prisma.userAddress.deleteMany({ where: { id: BigInt(String(req.params.id)), user_id: req.user!.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// CRUD /users/documents/
usersRouter.get("/documents/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    res.json(await prisma.userDocument.findMany({ where: { user_id: req.user!.id }, orderBy: { created_at: "desc" } }));
  } catch (err) {
    next(err);
  }
});

usersRouter.post("/documents/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const b = req.body || {};
    const doc = await prisma.userDocument.create({
      data: {
        user_id: req.user!.id,
        document_type: String(b.document_type || "id_proof"),
        document_number_masked: String(b.document_number_masked || b.title || ""),
        file_url: String(b.file_url || ""),
        status: "pending",
        review_notes: "",
      },
    });
    res.status(201).json(doc);
  } catch (err) {
    next(err);
  }
});

usersRouter.delete("/documents/:id/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    await prisma.userDocument.deleteMany({ where: { id: BigInt(String(req.params.id)), user_id: req.user!.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
