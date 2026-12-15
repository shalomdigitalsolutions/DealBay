"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, HeartHandshake, Shield } from "lucide-react";
import { api } from "@/lib/api";
import { INDIAN_CITIES, resolveMediaUrl } from "@/lib/utilities";
import type { MatrimonyProfile } from "@/types/dealbay";

export default function MatrimonyPage() {
  const [gender, setGender] = useState("");
  const [city, setCity] = useState("");
  const [minAge, setMinAge] = useState("");
  const [maxAge, setMaxAge] = useState("");

  const qs = new URLSearchParams();
  if (gender) qs.set("gender", gender);
  if (city) qs.set("city", city);
  if (minAge) qs.set("min_age", minAge);
  if (maxAge) qs.set("max_age", maxAge);

  const { data: profilesRes, isLoading } = useQuery({
    queryKey: ["matrimony-profiles", gender, city, minAge, maxAge],
    queryFn: () => api.get<{ results: MatrimonyProfile[] }>(`/matrimony/profiles/?${qs.toString()}`),
  });

  return (
    <div className="dealbay-container py-8">
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-[#EAF3FC] p-6 sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1769AA]">
            <Shield className="h-3.5 w-3.5" /> Privacy-Protected Matrimony
          </span>
          <h1 className="mt-1 text-2xl font-extrabold text-[#123B63]">Matrimony &amp; Matchmaking</h1>
          <p className="mt-1 text-sm text-slate-600">
            Fictional demonstration profiles in dev mode. Contact info is hidden from guests and unlocked only on mutual match.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/interests" className="dealbay-btn-primary">
            <HeartHandshake className="h-4 w-4" /> My Profile &amp; Matches
          </Link>
          <Link href="/matrimony/membership" className="dealbay-btn-secondary bg-white">
            Privacy Charter
          </Link>
        </div>
      </div>

      <div className="dealbay-card mt-6 grid grid-cols-1 gap-3 p-4 sm:grid-cols-4">
        <select value={gender} onChange={(e) => setGender(e.target.value)} className="dealbay-input">
          <option value="">All Profiles</option>
          <option value="female">Bride</option>
          <option value="male">Groom</option>
        </select>
        <select value={city} onChange={(e) => setCity(e.target.value)} className="dealbay-input">
          <option value="">All Cities</option>
          {INDIAN_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <input type="number" value={minAge} onChange={(e) => setMinAge(e.target.value)} placeholder="Min Age (21+)" className="dealbay-input" />
        <input type="number" value={maxAge} onChange={(e) => setMaxAge(e.target.value)} placeholder="Max Age" className="dealbay-input" />
      </div>

      {isLoading ? (
        <p className="mt-8 text-sm text-slate-500">Loading verified profiles...</p>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {profilesRes?.results?.map((p) => (
            <Link key={p.id} href={`/matrimony/profile/${p.id}`} className="dealbay-card-hover overflow-hidden">
              <div className="relative aspect-[4/3] bg-slate-100">
                <img
                  src={resolveMediaUrl(p.primary_photo, "/images/placeholders/matrimony-private.png")}
                  alt={p.display_name}
                  className="h-full w-full object-cover"
                />
                {p.is_demo && (
                  <span className="absolute bottom-2 left-2 rounded-md bg-slate-900/75 px-2 py-0.5 text-[10px] font-semibold text-white">
                    Demo Profile
                  </span>
                )}
              </div>
              <div className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <h2 className="font-bold text-slate-900">{p.display_name}</h2>
                    {p.is_verified && <BadgeCheck className="h-4 w-4 text-[#1769AA]" />}
                  </div>
                  <span className="rounded-md bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700">
                    {p.age} yrs
                  </span>
                </div>
                <p className="mt-1 text-xs font-semibold text-[#1769AA]">{p.occupation}</p>
                <p className="mt-0.5 text-xs text-slate-600">{p.education}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {p.city}, {p.state} • {p.mother_tongue}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
