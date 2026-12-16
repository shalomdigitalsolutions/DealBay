"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  BadgeCheck,
  ChevronRight,
  Crown,
  Heart,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  UserPlus,
  Users,
} from "lucide-react";
import { api } from "@/lib/api";
import { INDIAN_CITIES } from "@/lib/utilities";
import { ModuleHeroBanner } from "@/components/modules/ModuleHeroBanner";
import { ModuleSearchBar } from "@/components/modules/ModuleSearchBar";
import { ModuleQuickActions } from "@/components/modules/ModuleQuickActions";
import { PromotionalBanner } from "@/components/modules/PromotionalBanner";
import { MatrimonyProfileCard } from "@/components/modules/MatrimonyProfileCard";
import type { MatrimonyProfile } from "@/types/dealbay";

const MATRIMONY_PROMO_SLIDES = [
  {
    id: "better-life",
    titlePrefix: "Marriage",
    titleHighlight: "Builds a Better Life",
    image: "/images/banners/matrimony-rings-promo.jpg",
    imageAlt: "Golden wedding bands on cream silk",
    gradientClass: "from-[#9D0052] via-[#D81B7A] to-[#EC407A]",
    highlights: ["Verified Profiles", "Safe & Secure", "Privacy Protected", "Genuine Matches"],
  },
  {
    id: "privacy-first",
    titlePrefix: "Privacy-First",
    titleHighlight: "Trusted Matchmaking",
    image: "/images/banners/matrimony-wedding-hero.jpg",
    imageAlt: "Happy Indian wedding couple",
    gradientClass: "from-[#880E4F] via-[#C2185B] to-[#E91E63]",
    highlights: ["Photo Controls", "Mutual Match Unlock", "Moderated Profiles", "Pan-India Families"],
  },
];

const COMMUNITIES = [
  { label: "Hindu", image: "/images/shopping/handloom/pembarthi-brassware.jpg", badgeColor: "bg-[#FFF2B8]" },
  { label: "Muslim", image: "/images/shopping/handloom/indian-handicrafts.jpg", badgeColor: "bg-[#DFFFE5]" },
  { label: "Christian", image: "/images/shopping/handloom/kalamkari-fabric.jpg", badgeColor: "bg-[#E7F6FF]" },
  { label: "Sikh", image: "/images/shopping/handloom/gadwal-saree.jpg", badgeColor: "bg-[#FFF2B8]" },
  { label: "Buddhist", image: "/images/shopping/handloom/pochampally-ikat-saree.jpg", badgeColor: "bg-[#F0E3FF]" },
  { label: "Others", icon: true, badgeColor: "bg-[#FFE4F1]" },
];

export default function MatrimonyPage() {
  const [searchText, setSearchText] = useState("");
  const [gender, setGender] = useState("");
  const [city, setCity] = useState("");
  const [minAge, setMinAge] = useState("");
  const [maxAge, setMaxAge] = useState("");
  const [communityFilter, setCommunityFilter] = useState("");

  const qs = new URLSearchParams();
  if (gender) qs.set("gender", gender);
  if (city) qs.set("city", city);
  if (minAge) qs.set("min_age", minAge);
  if (maxAge) qs.set("max_age", maxAge);

  const { data: profilesRes, isLoading } = useQuery({
    queryKey: ["matrimony-profiles", gender, city, minAge, maxAge],
    queryFn: () => api.get<{ results: MatrimonyProfile[] }>(`/matrimony/profiles/?${qs.toString()}`),
  });

  const allProfiles = profilesRes?.results || [];
  const filteredProfiles = allProfiles.filter((p) => {
    const matchesSearch =
      !searchText.trim() ||
      [p.display_name, p.occupation, p.education, p.city, p.religion, p.mother_tongue]
        .join(" ")
        .toLowerCase()
        .includes(searchText.trim().toLowerCase());
    const matchesCommunity =
      !communityFilter ||
      communityFilter === "Others" ||
      (p.religion || "").toLowerCase().includes(communityFilter.toLowerCase());
    return matchesSearch && matchesCommunity;
  });

  const quickActions = [
    {
      label: "Find Matches",
      icon: <Search className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#FFE4F1] text-[#D81B7A]",
      href: "#featured-profiles",
    },
    {
      label: "Register Now",
      icon: <UserPlus className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#F0E3FF] text-[#7E22CE]",
      href: "/dashboard/interests?create=profile",
    },
    {
      label: "Advanced Search",
      icon: <SlidersHorizontal className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#DFFFE5] text-[#16A34A]",
      href: "#matrimony-filters",
    },
    {
      label: "Members Online",
      icon: <Users className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#FFF2B8] text-[#FF6500]",
      href: "/matrimony/profiles",
    },
    {
      label: "Verified Profiles",
      icon: <BadgeCheck className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#E7F6FF] text-[#0879E8]",
      href: "#featured-profiles",
    },
    {
      label: "Premium Membership",
      icon: <Heart className="h-4 w-4 fill-current sm:h-5 sm:w-5" />,
      iconBg: "bg-[#FFE4F1] text-[#E11D48]",
      href: "/matrimony/membership",
    },
  ];

  return (
    <div className="bg-[#F7F9FC] pb-10">
      {/* 1 & 2. Magenta/Pink Matrimony Hero Banner */}
      <ModuleHeroBanner
        theme="matrimony"
        icon={
          <svg viewBox="0 0 40 36" fill="none" className="h-7 w-8 text-white sm:h-9 sm:w-10" aria-hidden="true">
            <path
              d="M20 31C20 31 5 21.5 5 11.5C5 6.8 8.6 3.5 12.8 3.5C15.8 3.5 18.4 5.2 20 7.7C21.6 5.2 24.2 3.5 27.2 3.5C31.4 3.5 35 6.8 35 11.5C35 21.5 20 31 20 31Z"
              stroke="currentColor"
              strokeWidth="2.4"
              fill="currentColor"
              fillOpacity="0.18"
            />
            <circle cx="15" cy="14" r="2.5" fill="currentColor" />
            <circle cx="25" cy="14" r="2.5" fill="currentColor" />
            <path d="M11 22.5C11 19.5 12.8 18 15 18C17.2 18 19 19.5 19 22.5" fill="currentColor" />
            <path d="M21 22.5C21 19.5 22.8 18 25 18C27.2 18 29 19.5 29 22.5" fill="currentColor" />
          </svg>
        }
        titlePrefix="Matrimony &"
        titleHighlight="Matchmaking"
        subtitle="Find Your Life Partner"
        image="/images/banners/matrimony-wedding-hero.jpg"
        imageAlt="Indian wedding couple on DealBay Matrimony"
        ctaSlot={
          <>
            <Link href="/dashboard/interests?create=profile" className="rounded-full bg-[#FFD900] px-4 py-2 text-xs font-extrabold text-[#07165B] shadow hover:brightness-105">
              Create Free Profile
            </Link>
            <Link href="/matrimony/membership" className="rounded-full bg-white/15 px-4 py-2 text-xs font-bold text-white backdrop-blur-sm hover:bg-white/25">
              Privacy Charter
            </Link>
          </>
        }
      />

      {/* 3. Overlapping Search Bar */}
      <ModuleSearchBar
        value={searchText}
        onChange={setSearchText}
        onSubmit={(val) => setSearchText(val)}
        placeholder="Search by Age, Community, Location, Education..."
      />

      {/* 4. Six Quick Actions */}
      <ModuleQuickActions items={quickActions} />

      {/* 5 & 6. Promotional Banner with Trust Highlights */}
      <PromotionalBanner slides={MATRIMONY_PROMO_SLIDES} dotCount={3} />

      {/* 7. Browse by Community */}
      <section className="mx-auto mt-5 w-full max-w-7xl px-2.5 sm:mt-7 sm:px-6 lg:px-8">
        <div className="mb-2.5 flex items-center justify-between gap-2 sm:mb-3.5">
          <h2 className="flex items-center gap-1.5 text-[15px] font-black tracking-tight text-[#07165B] sm:text-xl">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#D81B7A] text-white">
              <Heart className="h-3.5 w-3.5 fill-white" />
            </span>
            Browse by Community
          </h2>
          <button
            type="button"
            onClick={() => setCommunityFilter("")}
            className="inline-flex items-center gap-0.5 text-xs font-extrabold text-[#07165B] hover:text-[#D81B7A] sm:text-sm"
          >
            View All <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-6 gap-1.5 sm:gap-3.5">
          {COMMUNITIES.map((com) => {
            const active = communityFilter === com.label;
            return (
              <button
                key={com.label}
                type="button"
                onClick={() => setCommunityFilter(active ? "" : com.label)}
                className={`flex flex-col items-center justify-between rounded-2xl border p-1.5 text-center shadow-[0_2px_8px_rgba(7,22,91,0.05)] transition hover:-translate-y-0.5 sm:p-3 ${
                  active
                    ? "border-[#D81B7A] bg-[#FFE4F1]"
                    : "border-slate-100 bg-white hover:border-[#D81B7A]/40"
                }`}
              >
                {com.icon ? (
                  <div className="flex h-12 w-full items-center justify-center rounded-xl bg-[#FFE4F1] text-[#D81B7A] sm:h-16">
                    <Users className="h-6 w-6 sm:h-8 sm:w-8" />
                  </div>
                ) : (
                  <div className="h-12 w-full overflow-hidden rounded-xl bg-[#F7F9FC] sm:h-16">
                    <img src={com.image} alt={com.label} className="h-full w-full object-cover" />
                  </div>
                )}
                <span className="mt-1.5 text-[9.5px] font-extrabold text-[#07165B] sm:mt-2 sm:text-xs">
                  {com.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 8. Create Your Profile Promotional Banner */}
      <section className="mx-auto mt-5 w-full max-w-7xl px-2.5 sm:mt-7 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FCC2DF] bg-gradient-to-r from-[#FFF0F7] via-white to-[#FFE4F1] px-4 py-3.5 shadow-sm sm:px-6 sm:py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-[#D81B7A] shadow-sm sm:h-12 sm:w-12">
              <Heart className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-bold text-[#07165B] sm:text-base">
                Are You Looking for a <span className="font-black text-[#07165B]">Life Partner?</span>
              </p>
              <p className="flex items-center gap-1 text-[10.5px] font-medium text-slate-600 sm:text-xs">
                <Shield className="h-3 w-3 text-[#D81B7A]" /> Fictional demo profiles • Contact info strictly protected
              </p>
            </div>
          </div>
          <Link
            href="/dashboard/interests?create=profile"
            className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#E6007A] to-[#C2066A] px-4 py-2 text-xs font-extrabold text-white shadow transition hover:brightness-110 sm:px-5 sm:py-2.5 sm:text-sm"
          >
            Create Your Profile Now <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Filters */}
      <section id="matrimony-filters" className="mx-auto mt-6 w-full max-w-7xl px-2.5 sm:px-6 lg:px-8">
        <div className="dealbay-card grid grid-cols-2 gap-2.5 p-3.5 sm:grid-cols-4 sm:gap-3 sm:p-4">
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
      </section>

      {/* 9. Featured Profiles */}
      <section id="featured-profiles" className="mx-auto mt-6 w-full max-w-7xl px-2.5 sm:mt-8 sm:px-6 lg:px-8">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-black text-[#07165B] sm:text-xl">Featured Profiles</h2>
            <p className="text-[11px] text-slate-600 sm:text-xs">
              Fictional demonstration profiles — contact info hidden until mutual match
            </p>
          </div>
          <Link href="/matrimony/profiles" className="text-xs font-bold text-[#D81B7A] hover:underline sm:text-sm">
            View All →
          </Link>
        </div>

        {isLoading ? (
          <p className="text-sm text-slate-500">Loading verified profiles...</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
            {filteredProfiles.map((p) => (
              <MatrimonyProfileCard key={p.id} profile={p} />
            ))}
          </div>
        )}
      </section>

      {/* 10. Recommended Matches */}
      {allProfiles.length > 0 && (
        <section className="mx-auto mt-9 w-full max-w-7xl px-2.5 sm:px-6 lg:px-8">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-base font-black text-[#07165B] sm:text-xl">
              <Sparkles className="h-4 w-4 text-[#D81B7A]" /> Recommended Matches
            </h2>
            <Link href="/matrimony/membership" className="inline-flex items-center gap-1 text-xs font-bold text-[#0879E8] hover:underline sm:text-sm">
              <Crown className="h-3.5 w-3.5 text-[#FF6500]" /> Privacy &amp; Plans
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
            {allProfiles.slice(0, 4).map((p) => (
              <MatrimonyProfileCard key={`rec-${p.id}`} profile={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
