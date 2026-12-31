import { Router } from "express";
import { prisma } from "../../config/prisma";
import { notifyUser } from "../../lib/notify";
import { type AuthenticatedRequest, requireAuth } from "../../middleware/auth";
import { HttpError } from "../../middleware/errorHandler";

async function checkMatrimonyChatAllowed(senderId: bigint, recipientId: bigint) {
  const blockedByRecipient = await prisma.profileBlock.findFirst({
    where: { blocker_id: recipientId, blocked_user_id: senderId },
  });
  if (blockedByRecipient) throw new HttpError(403, "You cannot message this user due to privacy settings.");
  const blockedBySender = await prisma.profileBlock.findFirst({
    where: { blocker_id: senderId, blocked_user_id: recipientId },
  });
  if (blockedBySender) throw new HttpError(403, "Unblock this profile before sending messages.");

  const match = await prisma.matrimonyInterest.findFirst({
    where: {
      status: "accepted",
      OR: [
        { sender: { user_id: senderId }, recipient: { user_id: recipientId } },
        { sender: { user_id: recipientId }, recipient: { user_id: senderId } },
      ],
    },
  });
  if (!match) throw new HttpError(403, "Messaging in Matrimony is only permitted after mutual interest acceptance.");
}

async function serializeConversation(convId: bigint, currentUserId: bigint) {
  const conv = await prisma.conversation.findUnique({
    where: { id: convId },
    include: {
      members: { include: { user: { select: { id: true, full_name: true } } } },
      messages: { orderBy: { created_at: "desc" }, take: 1, include: { sender: { select: { full_name: true } } } },
    },
  });
  if (!conv) return null;
  const unread = await prisma.message.count({
    where: { conversation_id: conv.id, is_read: false, sender_id: { not: currentUserId } },
  });
  const last = conv.messages[0];
  return {
    id: Number(conv.id),
    module: conv.module,
    context_type: conv.context_type,
    context_id: conv.context_id,
    title: conv.title,
    participants: conv.members.map((m) => ({
      user_id: Number(m.user_id),
      full_name: m.user.full_name,
      last_read_at: m.last_read_at,
    })),
    last_message: last
      ? {
          id: Number(last.id),
          conversation: Number(last.conversation_id),
          sender: Number(last.sender_id),
          sender_name: last.sender.full_name,
          body: last.body,
          attachment_url: last.attachment_url,
          is_read: last.is_read,
          created_at: last.created_at,
        }
      : null,
    unread_count: unread,
    updated_at: conv.updated_at,
  };
}

export const messagingRouter = Router();

messagingRouter.get("/conversations/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const convs = await prisma.conversation.findMany({
      where: { members: { some: { user_id: req.user!.id } } },
      orderBy: { updated_at: "desc" },
      select: { id: true },
    });
    const results = [];
    for (const c of convs) {
      const s = await serializeConversation(c.id, req.user!.id);
      if (s) results.push(s);
    }
    res.json({ count: results.length, results });
  } catch (err) {
    next(err);
  }
});

messagingRouter.post("/conversations/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const recipientIdRaw = Number(req.body?.recipient_id);
    if (!Number.isFinite(recipientIdRaw) || recipientIdRaw <= 0) {
      throw new HttpError(400, "Recipient user ID is required.");
    }
    const recipientId = BigInt(recipientIdRaw);
    if (recipientId === req.user!.id) {
      throw new HttpError(400, "Cannot start a conversation with yourself.");
    }
    const recipient = await prisma.user.findFirst({ where: { id: recipientId, is_active: true } });
    if (!recipient) throw new HttpError(404, "Recipient not found.");

    const mod = String(req.body?.module || "general");
    if (mod === "matrimony") await checkMatrimonyChatAllowed(req.user!.id, recipientId);

    const contextType = String(req.body?.context_type || "");
    const contextId = req.body?.context_id ? Number(req.body.context_id) : null;
    const title = String(req.body?.title || `Chat with ${recipient.full_name}`).slice(0, 200);

    let conv = await prisma.conversation.findFirst({
      where: {
        module: mod,
        ...(contextType && contextId ? { context_type: contextType, context_id: contextId } : {}),
        AND: [
          { members: { some: { user_id: req.user!.id } } },
          { members: { some: { user_id: recipientId } } },
        ],
      },
    });
    if (!conv) {
      conv = await prisma.conversation.create({
        data: {
          module: mod,
          context_type: contextType,
          context_id: contextId,
          title,
          members: {
            create: [
              { user_id: req.user!.id, joined_at: new Date() },
              { user_id: recipientId, joined_at: new Date() },
            ],
          },
        },
      });
    }

    const initialBody = String(req.body?.body || "").trim();
    if (initialBody) {
      await prisma.message.create({
        data: { conversation_id: conv.id, sender_id: req.user!.id, body: initialBody, attachment_url: "", is_read: false },
      });
      await prisma.conversation.update({ where: { id: conv.id }, data: { updated_at: new Date() } });
      await notifyUser(recipientId, {
        category: "message",
        title: `New message from ${req.user!.full_name}`,
        message: initialBody.slice(0, 140),
        link: `/dashboard/messages?conversation=${conv.id}`,
      });
    }

    res.status(201).json(await serializeConversation(conv.id, req.user!.id));
  } catch (err) {
    next(err);
  }
});

messagingRouter.get("/conversations/:conversationId/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const convId = BigInt(String(req.params.conversationId));
    const membership = await prisma.conversationMember.findFirst({
      where: { conversation_id: convId, user_id: req.user!.id },
    });
    if (!membership) throw new HttpError(403, "You are not a member of this conversation.");

    await prisma.message.updateMany({
      where: { conversation_id: convId, is_read: false, sender_id: { not: req.user!.id } },
      data: { is_read: true },
    });
    await prisma.conversationMember.update({
      where: { id: membership.id },
      data: { last_read_at: new Date() },
    });

    const msgs = await prisma.message.findMany({
      where: { conversation_id: convId },
      include: { sender: { select: { full_name: true } } },
      orderBy: { created_at: "asc" },
    });

    res.json({
      conversation: await serializeConversation(convId, req.user!.id),
      messages: msgs.map((m) => ({
        id: Number(m.id),
        conversation: Number(m.conversation_id),
        sender: Number(m.sender_id),
        sender_name: m.sender.full_name,
        body: m.body,
        attachment_url: m.attachment_url,
        is_read: m.is_read,
        created_at: m.created_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

messagingRouter.post("/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const convIdRaw = Number(req.body?.conversation_id);
    const body = String(req.body?.body || "").trim();
    if (!Number.isFinite(convIdRaw) || !body) {
      throw new HttpError(400, "conversation_id and body are required.");
    }
    const convId = BigInt(convIdRaw);
    const conv = await prisma.conversation.findUnique({
      where: { id: convId },
      include: { members: { include: { user: true } } },
    });
    if (!conv) throw new HttpError(404, "Conversation not found.");
    if (!conv.members.some((m) => m.user_id === req.user!.id)) {
      throw new HttpError(403, "You are not a member of this conversation.");
    }

    const others = conv.members.filter((m) => m.user_id !== req.user!.id);
    if (conv.module === "matrimony") {
      for (const m of others) await checkMatrimonyChatAllowed(req.user!.id, m.user_id);
    }

    const msg = await prisma.message.create({
      data: {
        conversation_id: convId,
        sender_id: req.user!.id,
        body,
        attachment_url: String(req.body?.attachment_url || ""),
        is_read: false,
      },
    });
    await prisma.conversation.update({ where: { id: convId }, data: { updated_at: new Date() } });
    for (const m of others) {
      await notifyUser(m.user_id, {
        category: "message",
        title: `New message from ${req.user!.full_name}`,
        message: body.slice(0, 140),
        link: `/dashboard/messages?conversation=${convId}`,
      });
    }

    res.status(201).json({
      id: Number(msg.id),
      conversation: Number(msg.conversation_id),
      sender: Number(msg.sender_id),
      sender_name: req.user!.full_name,
      body: msg.body,
      attachment_url: msg.attachment_url,
      is_read: msg.is_read,
      created_at: msg.created_at,
    });
  } catch (err) {
    next(err);
  }
});
