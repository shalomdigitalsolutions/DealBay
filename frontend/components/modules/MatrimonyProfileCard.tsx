"use client";

import React from "react";
import Link from "next/link";
import { BadgeCheck, ShieldCheck } from "lucide-react";
import { resolveMediaUrl } from "@/lib/utilities";
import type { MatrimonyProfile } from "@/types/dealbay";

export function MatrimonyProfileCard({ profile }: { profile: MatrimonyProfile }) {
  return (
    <Link
      href={`/matrimony/profile/${profile.id}`}
      className="dealbay-card-hover flex flex-col overflow-hidden"
    >
      <div className="relative aspect-[4/3] bg-slate-100">
        <img
          src={resolveMediaUrl(profile.primary_photo, "/images/placeholders/matrimony-private.png")}
          alt={profile.display_name}
          className="h-full w-full object-cover"
        />
        {profile.is_demo && (
          <span className="absolute bottom-2 left-2 rounded-full bg-[#07165B]/80 px-2.5 py-0.5 text-[10px] font-bold text-white">
            Demo Profile
          </span>
        )}
        <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-bold text-[#C2066A] shadow-sm">
          <ShieldCheck className="h-3 w-3" /> Privacy Safe
        </span>
      </div>
      <div className="p-3 sm:p-4">
        <div className="flex items-center justify-between gap-1">
          <div className="flex min-w-0 items-center gap-1">
            <h3 className="truncate text-xs font-extrabold text-[#07165B] sm:text-sm">{profile.display_name}</h3>
            {profile.is_verified && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#0879E8]" />}
          </div>
          <span className="shrink-0 rounded-full bg-[#FFE4F1] px-2 py-0.5 text-[10px] font-bold text-[#C2066A] sm:text-xs">
            {profile.age} yrs
          </span>
        </div>
        <p className="mt-1 truncate text-[11px] font-bold text-[#0879E8] sm:text-xs">{profile.occupation}</p>
        <p className="mt-0.5 truncate text-[11px] text-slate-600">{profile.education}</p>
        <p className="mt-1 truncate text-[10.5px] text-slate-500">
          {profile.city}, {profile.state} • {profile.religion || profile.mother_tongue}
        </p>
      </div>
    </Link>
  );
}
