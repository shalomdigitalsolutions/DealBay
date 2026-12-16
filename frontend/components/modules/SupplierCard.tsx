"use client";

import React from "react";
import Link from "next/link";
import { BadgeCheck, Building2, MapPin } from "lucide-react";
import { resolveMediaUrl } from "@/lib/utilities";
import type { BusinessProfile } from "@/types/dealbay";

export function SupplierCard({
  supplier,
  variant = "compact",
}: {
  supplier: BusinessProfile;
  variant?: "compact" | "detailed";
}) {
  if (variant === "compact") {
    return (
      <Link
        href={`/b2b/businesses?slug=${supplier.slug}`}
        className="flex flex-col items-center justify-between rounded-2xl border border-slate-100 bg-white p-2.5 text-center shadow-[0_2px_10px_rgba(7,22,91,0.06)] transition hover:-translate-y-0.5 hover:border-[#0879E8]/40 hover:shadow-card sm:p-4"
      >
        <div className="h-12 w-12 overflow-hidden rounded-xl border border-slate-100 bg-[#F7F9FC] sm:h-16 sm:w-16">
          <img
            src={resolveMediaUrl(supplier.logo_url, "/images/placeholders/b2b.png")}
            alt={supplier.company_name}
            className="h-full w-full object-cover"
          />
        </div>
        <h3 className="mt-2 line-clamp-2 text-[10px] font-extrabold leading-tight text-[#07165B] sm:text-xs">
          {supplier.company_name}
        </h3>
        <span className="mt-1.5 inline-flex items-center gap-0.5 text-[9px] font-bold text-[#16A34A] sm:text-[11px]">
          <BadgeCheck className="h-3 w-3 shrink-0 fill-[#16A34A] text-white" />
          Verified Supplier
        </span>
      </Link>
    );
  }

  return (
    <Link
      href={`/b2b/businesses?slug=${supplier.slug}`}
      className="dealbay-card-hover flex items-start gap-4 p-4 sm:p-5"
    >
      <img
        src={resolveMediaUrl(supplier.logo_url, "/images/placeholders/b2b.png")}
        alt={supplier.company_name}
        className="h-16 w-16 shrink-0 rounded-2xl object-cover"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <Building2 className="h-4 w-4 shrink-0 text-[#0879E8]" />
          <h3 className="truncate text-sm font-extrabold text-[#07165B] sm:text-base">{supplier.company_name}</h3>
          {supplier.is_verified && <BadgeCheck className="h-4 w-4 shrink-0 text-[#16A34A]" />}
        </div>
        <p className="mt-0.5 text-xs font-bold text-[#0879E8]">
          {supplier.business_type.toUpperCase()} • {supplier.industry}
        </p>
        <p className="mt-1 line-clamp-2 text-xs text-slate-600">{supplier.description}</p>
        <p className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-slate-500">
          <MapPin className="h-3 w-3 text-[#FF6500]" /> {supplier.city}, {supplier.state}
        </p>
      </div>
    </Link>
  );
}
