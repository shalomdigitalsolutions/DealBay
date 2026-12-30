"use client";

import React from "react";
import Link from "next/link";
import {
  BadgeCheck,
  BookOpen,
  Briefcase,
  Building2,
  Car,
  Dumbbell,
  Heart,
  KeyRound,
  Laptop,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Refrigerator,
  Shirt,
  Smartphone,
  Sofa,
  Sparkles,
} from "lucide-react";
import {
  buildWhatsAppUrl,
  formatRelativeDate,
  getConditionMeta,
} from "@/data/demo/classifieds";
import { formatINR, resolveMediaUrl } from "@/lib/utilities";
import type { ClassifiedAd } from "@/types/dealbay";

export function ClassifiedCategoryIcon({
  icon,
  className = "h-5 w-5",
}: {
  icon: string;
  className?: string;
}) {
  switch (icon) {
    case "smartphone":
      return <Smartphone className={className} />;
    case "laptop":
      return <Laptop className={className} />;
    case "car":
      return <Car className={className} />;
    case "sofa":
      return <Sofa className={className} />;
    case "refrigerator":
      return <Refrigerator className={className} />;
    case "shirt":
      return <Shirt className={className} />;
    case "building":
      return <Building2 className={className} />;
    case "key":
      return <KeyRound className={className} />;
    case "briefcase":
      return <Briefcase className={className} />;
    case "book":
      return <BookOpen className={className} />;
    case "dumbbell":
      return <Dumbbell className={className} />;
    default:
      return <Package className={className} />;
  }
}

export interface ClassifiedCardProps {
  ad: ClassifiedAd;
  isSaved?: boolean;
  onToggleSave?: (adId: number) => void;
  onContact?: (ad: ClassifiedAd) => void;
}

export function ClassifiedCard({
  ad,
  isSaved = false,
  onToggleSave,
  onContact,
}: ClassifiedCardProps) {
  const cond = getConditionMeta(ad.condition);
  const priceLabel = formatINR(ad.price);
  const waUrl = buildWhatsAppUrl(ad.seller_phone, ad.title, priceLabel);

  return (
    <article className="group flex flex-col overflow-hidden rounded-[20px] border border-slate-200/90 bg-white shadow-[0_3px_14px_rgba(7,22,91,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0879E8]/45 hover:shadow-[0_12px_28px_rgba(8,121,232,0.13)]">
      {/* Image area */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        <Link href={`/classifieds/${ad.slug || ad.id}`} className="block h-full w-full">
          <img
            src={resolveMediaUrl(ad.primary_image, "/images/placeholders/shopping.png")}
            alt={ad.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </Link>

        {/* Top-left badges */}
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-wrap items-center gap-1.5">
          {ad.is_featured && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FF6500] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white shadow-sm">
              <Sparkles className="h-2.5 w-2.5" /> Featured
            </span>
          )}
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide shadow-sm ${cond.badgeClass}`}
          >
            {cond.label}
          </span>
        </div>

        {/* Save button */}
        {onToggleSave && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleSave(ad.id);
            }}
            aria-label={isSaved ? "Remove from saved ads" : "Save ad"}
            className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#07165B] shadow-md backdrop-blur-sm transition hover:scale-105 hover:text-[#FF6500]"
          >
            <Heart
              className={`h-4 w-4 ${isSaved ? "fill-[#FF6500] text-[#FF6500]" : "text-slate-600"}`}
            />
          </button>
        )}
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <Link href={`/classifieds/${ad.slug || ad.id}`} className="block flex-1">
          {/* Price row */}
          <div className="flex flex-wrap items-baseline justify-between gap-1.5">
            <span className="text-lg font-black tracking-tight text-[#07165B] sm:text-xl">
              {priceLabel}
            </span>
            {ad.is_negotiable && Number(ad.price) > 0 && (
              <span className="rounded-full bg-[#E7F6FF] px-2 py-0.5 text-[10px] font-bold text-[#0879E8]">
                Negotiable
              </span>
            )}
          </div>

          {/* Title & Category */}
          <h3 className="mt-1.5 line-clamp-2 text-[13.5px] font-bold leading-snug text-slate-900 transition-colors group-hover:text-[#0879E8] sm:text-sm">
            {ad.title}
          </h3>
          <p className="mt-1 text-[11px] font-semibold text-[#0879E8]">
            {ad.category_name}
          </p>

          {/* Location & Date */}
          <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-slate-500">
            <span className="inline-flex min-w-0 items-center gap-1 truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#FF6500]" />
              <span className="truncate">{ad.location}</span>
            </span>
            <span className="shrink-0 font-medium text-slate-400">
              {formatRelativeDate(ad.created_at)}
            </span>
          </div>

          {/* Seller row */}
          <div className="mt-2 flex items-center gap-1.5 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
            <span className="truncate font-semibold text-[#07165B]">
              {ad.seller_name}
            </span>
            {ad.seller_verified && (
              <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#0879E8]" aria-label="Verified seller" />
            )}
          </div>
        </Link>

        {/* Action Buttons */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onContact?.(ad)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0879E8] px-2.5 py-2 text-[11.5px] font-bold text-white transition hover:bg-[#07165B]"
          >
            <Phone className="h-3.5 w-3.5 shrink-0" />
            <span>Contact</span>
          </button>
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#FF6500]/30 bg-[#FFF5EE] px-2.5 py-2 text-[11.5px] font-bold text-[#E05300] transition hover:bg-[#FF6500] hover:text-white"
          >
            <MessageCircle className="h-3.5 w-3.5 shrink-0" />
            <span>WhatsApp</span>
          </a>
        </div>
      </div>
    </article>
  );
}
