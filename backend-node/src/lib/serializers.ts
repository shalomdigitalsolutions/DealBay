import { prisma } from "../config/prisma";

export function normalizeIndianMobile(raw: string): string {
  let digits = (raw || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits;
}

export function maskPhone(phone: string | null | undefined): string {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.length >= 4 ? `${digits.slice(0, 2)}••••••${digits.slice(-2)}` : "••••••••••";
}

export function slugify(text: string): string {
  return (text || "ad")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 200) || "ad";
}

export function num(val: unknown): number {
  if (val === null || val === undefined) return 0;
  return Number(val);
}

export async function serializeUserSummary(userId: bigint) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      profile: true,
      user_roles: { include: { role: true } },
    },
  });
  if (!user) return null;

  const p = user.profile;
  const filled = p
    ? [p.avatar_url, p.bio, p.gender, p.date_of_birth, p.city, p.state, p.pincode].filter(Boolean).length
    : 0;
  const completionPct = Math.min(100, Math.round(((filled + 2) / 9) * 100));

  return {
    id: Number(user.id),
    email: user.email,
    mobile: user.mobile,
    full_name: user.full_name,
    is_staff: user.is_staff,
    is_superuser: user.is_superuser,
    email_verified: user.email_verified,
    mobile_verified: user.mobile_verified,
    is_verified: user.is_verified,
    is_suspended: user.is_suspended,
    created_at: user.created_at,
    profile: p
      ? {
          avatar_url: p.avatar_url,
          bio: p.bio,
          gender: p.gender,
          date_of_birth: p.date_of_birth,
          city: p.city,
          state: p.state,
          pincode: p.pincode,
          preferred_language: p.preferred_language,
          completion_percentage: completionPct,
        }
      : null,
    roles: user.user_roles.map((ur) => ({
      id: Number(ur.id),
      role_code: ur.role.code,
      role_name: ur.role.name,
      requires_verification: ur.role.requires_verification,
      status: ur.status,
      notes: ur.notes,
      approved_at: ur.approved_at,
      created_at: ur.created_at,
    })),
    approved_roles: user.user_roles.filter((ur) => ur.status === "approved").map((ur) => ur.role.code),
  };
}

export function serializeClassifiedAd(
  ad: {
    id: bigint;
    slug: string;
    title: string;
    description: string;
    price: unknown;
    is_negotiable: boolean;
    category_id: bigint;
    condition: string;
    location: string;
    city: string;
    state: string;
    seller_name: string;
    seller_phone: string;
    seller_verified: boolean;
    seller_type: string;
    images: unknown;
    is_featured: boolean;
    views_count: number;
    created_at: Date;
    status: string;
    rejection_reason: string;
    expires_at: Date | null;
    owner_id: bigint | null;
    category?: { name: string; slug: string } | null;
    owner?: { id: bigint; created_at: Date } | null;
  },
  mask = false
) {
  const imgs = Array.isArray(ad.images) ? ad.images.map(String) : [];
  const primaryImage = imgs[0] || "/images/placeholders/shopping.png";
  const memberSince = String((ad.owner?.created_at ?? ad.created_at).getFullYear());
  return {
    id: Number(ad.id),
    slug: ad.slug,
    title: ad.title,
    description: ad.description,
    price: String(ad.price),
    is_negotiable: ad.is_negotiable,
    category: Number(ad.category_id),
    category_name: ad.category?.name ?? "",
    category_slug: ad.category?.slug ?? "",
    condition: ad.condition,
    location: ad.location,
    city: ad.city,
    state: ad.state,
    seller_name: ad.seller_name,
    seller_phone: mask ? maskPhone(ad.seller_phone) : ad.seller_phone,
    seller_verified: ad.seller_verified,
    seller_member_since: memberSince,
    seller_type: ad.seller_type,
    images: imgs,
    primary_image: primaryImage,
    is_featured: ad.is_featured,
    views_count: ad.views_count,
    created_at: ad.created_at,
    status: ad.status,
    rejection_reason: ad.rejection_reason,
    expires_at: ad.expires_at,
    owner_id: ad.owner_id ? Number(ad.owner_id) : null,
  };
}

export function serializePayment(p: {
  id: bigint;
  order_reference: string;
  module: string;
  target_type: string;
  target_id: bigint;
  amount: unknown;
  currency: string;
  gateway: string;
  razorpay_order_id: string;
  razorpay_payment_id: string;
  status: string;
  failure_reason: string;
  metadata: unknown;
  created_at: Date;
}) {
  // Never expose razorpay_signature
  return {
    id: Number(p.id),
    order_reference: p.order_reference,
    module: p.module,
    target_type: p.target_type,
    target_id: Number(p.target_id),
    amount: String(Number(p.amount).toFixed(2)),
    currency: p.currency,
    gateway: p.gateway,
    razorpay_order_id: p.razorpay_order_id,
    razorpay_payment_id: p.razorpay_payment_id,
    status: p.status,
    failure_reason: p.failure_reason,
    metadata: p.metadata,
    created_at: p.created_at,
  };
}
