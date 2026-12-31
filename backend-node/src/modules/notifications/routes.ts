import { Router } from "express";
import { prisma } from "../../config/prisma";
import { type AuthenticatedRequest, requireAuth } from "../../middleware/auth";

export const notificationsRouter = Router();

notificationsRouter.get("/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const unreadOnly = ["1", "true", "True"].includes(String(req.query.unread || ""));
    const [rows, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { user_id: req.user!.id, ...(unreadOnly ? { is_read: false } : {}) },
        orderBy: { created_at: "desc" },
        take: 50,
      }),
      prisma.notification.count({ where: { user_id: req.user!.id, is_read: false } }),
    ]);
    res.json({
      count: rows.length,
      unread_count: unreadCount,
      results: rows,
    });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post("/read/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map((x: unknown) => BigInt(String(x))) : [];
    const updated = await prisma.notification.updateMany({
      where: {
        user_id: req.user!.id,
        is_read: false,
        ...(ids.length > 0 ? { id: { in: ids } } : {}),
      },
      data: { is_read: true, read_at: new Date() },
    });
    const unreadCount = await prisma.notification.count({ where: { user_id: req.user!.id, is_read: false } });
    res.json({ marked_read: updated.count, unread_count: unreadCount });
  } catch (err) {
    next(err);
  }
});
