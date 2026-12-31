import crypto from "node:crypto";
import { Router } from "express";
import { prisma } from "../../config/prisma";
import { maskPhone, PUBLIC_STATUSES, upsertSubmission } from "../../lib/adminRbac";
import { notifyUser } from "../../lib/notify";
import { type AuthenticatedRequest, isAdminOrModerator, optionalAuth, requireAuth } from "../../middleware/auth";
import { HttpError } from "../../middleware/errorHandler";

function serializeMatProfile(p: any, viewerId: bigint | null, matchedUserIds: Set<string>, isAdmin: boolean) {
  const isOwner = viewerId !== null && p.user_id === viewerId;
  const isMatched = viewerId !== null && matchedUserIds.has(p.user_id.toString());
  const revealContact = isOwner || isAdmin || isMatched;
  return {
    id: Number(p.id),
    user: Number(p.user_id),
    profile_code: p.profile_code,
    display_name: p.display_name,
    gender: p.gender,
    age: p.age,
    marital_status: p.marital_status,
    religion: p.religion,
    community: p.community,
    mother_tongue: p.mother_tongue,
    education: p.education,
    occupation: p.occupation,
    annual_income_range: p.annual_income_range,
    height_cm: p.height_cm,
    city: p.city,
    state: p.state,
    about: p.about,
    family_details: p.family_details,
    is_public_preview: p.is_public_preview,
    is_verified: p.is_verified,
    status: p.status,
    contact_phone: revealContact ? p.contact_phone : maskPhone(p.contact_phone),
    contact_revealed: revealContact,
    photos: (p.photos || []).map((ph: any) => ({ id: Number(ph.id), image_url: ph.image_url, is_primary: ph.is_primary, is_approved: ph.is_approved })),
    preferences: p.preferences || null,
    created_at: p.created_at,
  };
}

async function getMatchedUserIds(viewerId: bigint | null): Promise<Set<string>> {
  if (!viewerId) return new Set();
  const mine = await prisma.matrimonyProfile.findFirst({ where: { user_id: viewerId }, select: { id: true } });
  if (!mine) return new Set();
  const matches = await prisma.matrimonyInterest.findMany({
    where: { status: "accepted", OR: [{ sender_id: mine.id }, { recipient_id: mine.id }] },
    include: { sender: { select: { user_id: true } }, recipient: { select: { user_id: true } } },
  });
  const set = new Set<string>();
  for (const m of matches) {
    set.add(m.sender.user_id.toString());
    set.add(m.recipient.user_id.toString());
  }
  return set;
}

export const matrimonyRouter = Router();

matrimonyRouter.get("/profiles/", optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const mine = req.query.mine === "1";
    const admin = req.user ? await isAdminOrModerator(req.user) : false;
    const where: any = {};

    if (mine && req.user) {
      where.user_id = req.user.id;
    } else if (!admin) {
      where.status = { in: PUBLIC_STATUSES };
      if (!req.user) {
        where.is_public_preview = true;
      } else {
        const blocks = await prisma.profileBlock.findMany({
          where: { OR: [{ blocker_id: req.user.id }, { blocked_user_id: req.user.id }] },
          select: { blocker_id: true, blocked_user_id: true },
        });
        const excluded = new Set<bigint>();
        blocks.forEach((b) => {
          if (b.blocker_id !== req.user!.id) excluded.add(b.blocker_id);
          if (b.blocked_user_id !== req.user!.id) excluded.add(b.blocked_user_id);
        });
        if (excluded.size > 0) where.user_id = { notIn: Array.from(excluded) };
      }
    }

    if (req.query.gender) where.gender = String(req.query.gender);
    if (req.query.city) where.city = { contains: String(req.query.city) };
    if (req.query.education) where.education = { contains: String(req.query.education) };
    if (req.query.occupation) where.occupation = { contains: String(req.query.occupation) };
    if (req.query.mother_tongue) where.mother_tongue = { contains: String(req.query.mother_tongue) };
    if (req.query.min_age) where.age = { ...(where.age || {}), gte: Number(req.query.min_age) };
    if (req.query.max_age) where.age = { ...(where.age || {}), lte: Number(req.query.max_age) };
    if (req.query.search) {
      const q = String(req.query.search).trim();
      where.OR = [{ display_name: { contains: q } }, { occupation: { contains: q } }, { education: { contains: q } }, { city: { contains: q } }];
    }

    const [rows, matchedSet] = await Promise.all([
      prisma.matrimonyProfile.findMany({ where, include: { photos: true, preferences: true }, orderBy: { created_at: "desc" } }),
      getMatchedUserIds(req.user?.id ?? null),
    ]);
    res.json({ count: rows.length, results: rows.map((p) => serializeMatProfile(p, req.user?.id ?? null, matchedSet, admin)) });
  } catch (err) {
    next(err);
  }
});

matrimonyRouter.get("/profiles/:id/", optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const id = BigInt(String(req.params.id));
    const p = await prisma.matrimonyProfile.findUnique({ where: { id }, include: { photos: true, preferences: true } });
    if (!p) throw new HttpError(404, "Matrimony profile not found.");
    const admin = req.user ? await isAdminOrModerator(req.user) : false;
    const isOwner = req.user && p.user_id === req.user.id;
    if (!PUBLIC_STATUSES.includes(p.status) && !admin && !isOwner) throw new HttpError(404, "Profile not found.");
    const matchedSet = await getMatchedUserIds(req.user?.id ?? null);
    res.json(serializeMatProfile(p, req.user?.id ?? null, matchedSet, admin));
  } catch (err) {
    next(err);
  }
});

matrimonyRouter.post("/profiles/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const b = req.body || {};
    const existing = await prisma.matrimonyProfile.findFirst({ where: { user_id: req.user!.id } });
    let profile;
    if (existing) {
      profile = await prisma.matrimonyProfile.update({
        where: { id: existing.id },
        data: {
          ...(b.display_name !== undefined ? { display_name: String(b.display_name) } : {}),
          ...(b.city !== undefined ? { city: String(b.city) } : {}),
          ...(b.state !== undefined ? { state: String(b.state) } : {}),
          ...(b.education !== undefined ? { education: String(b.education) } : {}),
          ...(b.occupation !== undefined ? { occupation: String(b.occupation) } : {}),
          ...(b.about !== undefined || b.about_me !== undefined ? { about_me: String(b.about_me || b.about || "") } : {}),
          status: "pending_review",
        },
        include: { photos: true, preferences: true },
      });
    } else {
      profile = await prisma.matrimonyProfile.create({
        data: {
          user_id: req.user!.id,
          profile_code: `DBM-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
          display_name: String(b.display_name || req.user!.full_name),
          gender: String(b.gender || "other"),
          age: Number(b.age || 25),
          marital_status: String(b.marital_status || "Never Married"),
          religion: String(b.religion || ""),
          mother_tongue: String(b.mother_tongue || ""),
          education: String(b.education || ""),
          occupation: String(b.occupation || ""),
          annual_income_range: String(b.annual_income_range || ""),
          height_cm: b.height_cm ? Number(b.height_cm) : null,
          city: String(b.city || ""),
          state: String(b.state || ""),
          about_me: String(b.about_me || b.about || ""),
          family_details: String(b.family_details || ""),
          contact_phone: String(b.contact_phone || req.user!.mobile),
          is_public_preview: b.is_public_preview !== false,
          is_verified: false,
          status: "pending_review",
          rejection_reason: "",
        },
        include: { photos: true, preferences: true },
      });
    }
    await upsertSubmission({
      userId: req.user!.id,
      module: "matrimony",
      targetType: "matrimony_profile",
      targetId: profile.id,
      titleSnapshot: `Matrimony: ${profile.display_name} (${profile.profile_code})`,
      status: "pending_review",
    });
    res.status(201).json(serializeMatProfile(profile, req.user!.id, new Set(), false));
  } catch (err) {
    next(err);
  }
});

// Interests
matrimonyRouter.get("/interests/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const mine = await prisma.matrimonyProfile.findFirst({ where: { user_id: req.user!.id } });
    if (!mine) {
      res.json({ count: 0, results: [] });
      return;
    }
    const dir = String(req.query.direction || "all");
    const where: any =
      dir === "sent"
        ? { sender_id: mine.id }
        : dir === "received"
        ? { recipient_id: mine.id }
        : dir === "matches"
        ? { status: "accepted", OR: [{ sender_id: mine.id }, { recipient_id: mine.id }] }
        : { OR: [{ sender_id: mine.id }, { recipient_id: mine.id }] };
    const rows = await prisma.matrimonyInterest.findMany({ where, include: { sender: true, recipient: true }, orderBy: { created_at: "desc" } });
    res.json({
      count: rows.length,
      results: rows.map((i) => ({
        id: Number(i.id),
        sender: Number(i.sender_id),
        sender_name: i.sender.display_name,
        recipient: Number(i.recipient_id),
        recipient_name: i.recipient.display_name,
        message: i.message,
        status: i.status,
        created_at: i.created_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

matrimonyRouter.post("/interests/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const sender = await prisma.matrimonyProfile.findFirst({ where: { user_id: req.user!.id } });
    if (!sender) throw new HttpError(400, "Create your matrimonial profile before sending interests.");
    if (!PUBLIC_STATUSES.includes(sender.status)) throw new HttpError(400, "Your matrimonial profile must be approved before sending interests.");

    const recipient = await prisma.matrimonyProfile.findFirst({ where: { id: BigInt(String(req.body?.recipient)), status: { in: PUBLIC_STATUSES } } });
    if (!recipient) throw new HttpError(404, "Recipient profile not found.");
    if (recipient.id === sender.id) throw new HttpError(400, "Cannot send interest to your own profile.");

    const blocked = await prisma.profileBlock.findFirst({
      where: {
        OR: [
          { blocker_id: req.user!.id, blocked_user_id: recipient.user_id },
          { blocker_id: recipient.user_id, blocked_user_id: req.user!.id },
        ],
      },
    });
    if (blocked) throw new HttpError(403, "Action blocked due to privacy preferences.");

    const dup = await prisma.matrimonyInterest.findFirst({ where: { sender_id: sender.id, recipient_id: recipient.id } });
    if (dup) throw new HttpError(400, "You have already sent an interest to this profile.");

    const interest = await prisma.matrimonyInterest.create({
      data: { sender_id: sender.id, recipient_id: recipient.id, message: String(req.body?.message || ""), status: "pending" },
    });
    await notifyUser(recipient.user_id, {
      category: "matrimony",
      title: "New Matrimony Interest",
      message: `${sender.display_name} (${sender.city}) expressed interest in your profile.`,
      link: "/dashboard/interests",
    }).catch(() => {});
    res.status(201).json(interest);
  } catch (err) {
    next(err);
  }
});

matrimonyRouter.post("/interests/:pk/decision/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const pk = BigInt(String(req.params.pk));
    const decision = String(req.body?.decision || "");
    const interest = await prisma.matrimonyInterest.findUnique({ where: { id: pk }, include: { sender: true, recipient: true } });
    if (!interest) throw new HttpError(404, "Interest not found.");

    if (decision === "accept" || decision === "reject") {
      if (interest.recipient.user_id !== req.user!.id) throw new HttpError(403, "Only the recipient can accept or reject an interest.");
      const nextStatus = decision === "accept" ? "accepted" : "rejected";
      const updated = await prisma.matrimonyInterest.update({ where: { id: pk }, data: { status: nextStatus } });
      await notifyUser(interest.sender.user_id, {
        category: "matrimony",
        title: `Interest ${nextStatus.charAt(0).toUpperCase() + nextStatus.slice(1)}`,
        message: `${interest.recipient.display_name} ${nextStatus} your matrimonial interest.`,
        link: "/dashboard/interests",
      }).catch(() => {});
      res.json(updated);
      return;
    }
    if (decision === "withdraw") {
      if (interest.sender.user_id !== req.user!.id) throw new HttpError(403, "Only the sender can withdraw an interest.");
      res.json(await prisma.matrimonyInterest.update({ where: { id: pk }, data: { status: "withdrawn" } }));
      return;
    }
    throw new HttpError(400, "decision must be 'accept', 'reject', or 'withdraw'.");
  } catch (err) {
    next(err);
  }
});

// Block & Report
matrimonyRouter.post("/block/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const profile = await prisma.matrimonyProfile.findUnique({ where: { id: BigInt(String(req.body?.profile_id)) } });
    if (!profile) throw new HttpError(404, "Profile not found.");
    if (profile.user_id === req.user!.id) throw new HttpError(400, "Cannot block yourself.");
    await prisma.profileBlock.upsert({
      where: { blocker_id_blocked_user_id: { blocker_id: req.user!.id, blocked_user_id: profile.user_id } },
      update: {},
      create: { blocker_id: req.user!.id, blocked_user_id: profile.user_id, reason: String(req.body?.reason || "") },
    });
    res.json({ message: "Profile blocked." });
  } catch (err) {
    next(err);
  }
});

matrimonyRouter.get("/reports/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const admin = await isAdminOrModerator(req.user!);
    const rows = await prisma.profileReport.findMany({ where: admin ? {} : { reporter_id: req.user!.id }, orderBy: { created_at: "desc" } });
    res.json({ count: rows.length, results: rows });
  } catch (err) {
    next(err);
  }
});

matrimonyRouter.post("/reports/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const b = req.body || {};
    const rep = await prisma.profileReport.create({
      data: {
        reporter_id: req.user!.id,
        reported_profile_id: BigInt(String(b.reported_profile)),
        reason: String(b.reason || "reported"),
        details: String(b.details || ""),
        status: "open",
      },
    });
    res.status(201).json(rep);
  } catch (err) {
    next(err);
  }
});
