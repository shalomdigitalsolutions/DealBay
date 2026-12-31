import type { NextFunction, Request, Response } from "express";
import type { User } from "@prisma/client";
import { prisma } from "../config/prisma";
import { verifyAccessToken } from "../lib/jwt";
import { HttpError } from "./errorHandler";

export interface AuthenticatedRequest extends Request {
  user?: User;
  rawBody?: Buffer;
}

async function resolveBearerUser(req: Request): Promise<User | null> {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  try {
    const payload = verifyAccessToken(token);
    const user = await prisma.user.findUnique({ where: { id: BigInt(payload.user_id) } });
    if (!user || !user.is_active || user.is_deleted || user.is_suspended) return null;
    return user;
  } catch {
    return null;
  }
}

export const optionalAuth: (req: AuthenticatedRequest, res: Response, next: NextFunction) => void = (
  req,
  _res,
  next
) => {
  resolveBearerUser(req)
    .then((u) => {
      if (u) req.user = u;
      next();
    })
    .catch(() => next());
};

export const requireAuth: (req: AuthenticatedRequest, res: Response, next: NextFunction) => void = (
  req,
  _res,
  next
) => {
  resolveBearerUser(req)
    .then((u) => {
      if (!u) {
        next(new HttpError(401, "Authentication credentials were not provided."));
        return;
      }
      req.user = u;
      next();
    })
    .catch(() => next(new HttpError(401, "Invalid or expired token.")));
};

export async function isAdminOrModerator(user: User): Promise<boolean> {
  if (user.is_superuser || user.is_staff) return true;
  const roles = await prisma.userRole.findMany({
    where: { user_id: user.id, status: "approved" },
    include: { role: true },
  });
  return roles.some((r) => ["admin", "moderator", "support_staff"].includes(r.role.code));
}

export async function hasModuleAdminAccess(user: User, moduleCode: string): Promise<boolean> {
  if (user.is_superuser) return true;
  const profile = await prisma.adminProfile.findFirst({
    where: { user_id: user.id, is_active: true },
    include: {
      assignments: {
        where: { is_active: true },
        include: { module: true },
      },
    },
  });
  if (!profile) return false;
  if (profile.is_super_admin) return true;
  return profile.assignments.some((a) => a.module.code === moduleCode);
}

export const requireAdminOrModerator = (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
  if (!req.user) {
    next(new HttpError(401, "Authentication required."));
    return;
  }
  isAdminOrModerator(req.user)
    .then((ok) => {
      if (!ok) {
        next(new HttpError(403, "Administrator or moderator privileges required."));
        return;
      }
      next();
    })
    .catch(next);
};
