"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Heart,
  LayoutGrid,
  MapPin,
  PawPrint,
  PlusCircle,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import { ClassifiedCategoryIcon } from "@/components/classifieds/ClassifiedCard";
import {
  CLASSIFIED_CATEGORIES,
  formatRelativeDate,
  getConditionMeta,
} from "@/data/demo/classifieds";
import { formatINR, resolveMediaUrl } from "@/lib/utilities";
import type { ClassifiedAd } from "@/types/dealbay";

export interface OlxMobileTile {
  key: string;
  label: string;
  fullName: string;
  icon: string;
  categorySlug?: string;
  href?: string;
  searchHint?: string;
  isSeeAll?: boolean;
  iconColor: string;
}

// Exact OLX India two-row layout adapted to DealBay categories
export const OLX_MOBILE_TILES: OlxMobileTile[] = [
  // Row 1
  { key: "mobiles-tablets", label: "Mobiles", fullName: "Mobiles & Tablets", icon: "smartphone", categorySlug: "mobiles-tablets", iconColor: "text-[#0879E8]" },
  { key: "jobs", label: "Jobs", fullName: "Jobs", icon: "briefcase", categorySlug: "jobs", iconColor: "text-[#EA580C]" },
  { key: "fashion-accessories", label: "Fashion", fullName: "Fashion & Accessories", icon: "shirt", categorySlug: "fashion-accessories", iconColor: "text-[#C2066A]" },
  { key: "books-education", label: "Books & Edu", fullName: "Books & Education", icon: "book", categorySlug: "books-education", iconColor: "text-[#4338CA]" },
  { key: "see-all", label: "See All", fullName: "See All Categories", icon: "grid", isSeeAll: true, iconColor: "text-[#07165B]" },
  // Row 2
  { key: "cars-bikes", label: "Cars & Bikes", fullName: "Cars & Bikes", icon: "car", categorySlug: "cars-bikes", iconColor: "text-[#FF6500]" },
  { key: "furniture", label: "Furniture", fullName: "Furniture", icon: "sofa", categorySlug: "furniture", iconColor: "text-[#B45309]" },
  { key: "pets", label: "Pets", fullName: "Pets & Accessories", icon: "paw", categorySlug: "other-products", iconColor: "text-[#0F766E]" },
  { key: "services", label: "Services", fullName: "Services", icon: "wrench", href: "/services", iconColor: "text-[#7E22CE]" },
  { key: "electronics", label: "Electronics", fullName: "Electronics", icon: "laptop", categorySlug: "electronics", iconColor: "text-[#0284C7]" },
];

export function OlxTileIcon({ icon, className }: { icon: string; className: string }) {
  if (icon === "grid") return <LayoutGrid className={className} />;
  if (icon === "paw") return <PawPrint className={className} />;
  if (icon === "wrench") return <Wrench className={className} />;
  return <ClassifiedCategoryIcon icon={icon} className={className} />;
}

export interface MobileClassifiedsViewProps {
  ads: ClassifiedAd[];
  isLoading: boolean;
  savedIds: number[];
  selectedCategory: string;
  selectedCity: string;
  bannerTitle?: string;
  bannerBadge?: string;
  bannerImage?: string;
  bannerHref?: string;
  bannerCta?: string;
  onSelectCategory?: (slug: string) => void;
  onClearFilters?: () => void;
  onToggleSave: (adId: number) => void;
}

export function MobileClassifiedsView({
  ads,
  isLoading,
  savedIds,
  selectedCategory,
  selectedCity,
  bannerTitle = "Sell Old Items Fast — Post Free Ads",
  bannerBadge = "DealBay",
  bannerImage = "/images/banners/hero-slide-1.jpg",
  bannerHref = "/classifieds/post",
  bannerCta = "Post Free Ad",
  onSelectCategory,
  onClearFilters,
  onToggleSave,
}: MobileClassifiedsViewProps) {
  const [allCatsOpen, setAllCatsOpen] = useState(false);

  const cityActive = Boolean(selectedCity && selectedCity !== "All India");
  const catActive = Boolean(selectedCategory && selectedCategory !== "all");

  const activeCategoryName = catActive
    ? CLASSIFIED_CATEGORIES.find((c) => c.slug === selectedCategory)?.name || selectedCategory
    : "";

  const handleTileClick = (tile: OlxMobileTile) => {
    if (tile.isSeeAll) {
      setAllCatsOpen(true);
      return;
    }
    if (tile.categorySlug && onSelectCategory) {
      onSelectCategory(selectedCategory === tile.categorySlug ? "all" : tile.categorySlug);
    }
  };

  return (
    <div className="min-h-screen bg-white pb-6 md:hidden">
      {/* C. Compact Two-Row OLX-Style Category Grid (Zero hero section above!) */}
      <section className="border-b-[6px] border-[#F2F4F7] bg-white px-2.5 pb-3 pt-2.5">
        <div className="grid grid-cols-5 gap-x-1.5 gap-y-2.5">
          {OLX_MOBILE_TILES.map((tile) => {
            const isSelected = Boolean(tile.categorySlug && selectedCategory === tile.categorySlug && tile.key !== "pets");
            const inner = (
              <>
                <div
                  className={`flex h-[48px] w-[48px] items-center justify-center rounded-xl transition min-[360px]:h-[52px] min-[360px]:w-[52px] ${
                    isSelected
                      ? "bg-[#E7F6FF] ring-2 ring-[#0879E8]"
                      : tile.isSeeAll
                      ? "bg-[#EBF2FA]"
                      : "bg-[#F2F4F7]"
                  }`}
                >
                  <OlxTileIcon
                    icon={tile.icon}
                    className={`h-[22px] w-[22px] ${isSelected ? "text-[#0879E8]" : tile.iconColor}`}
                  />
                </div>
                <span
                  className={`mt-1 line-clamp-2 w-full text-center text-[9.5px] font-bold leading-[1.15] min-[375px]:text-[10.5px] ${
                    isSelected ? "text-[#0879E8]" : "text-[#07165B]"
                  }`}
                >
                  {tile.label}
                </span>
              </>
            );

            if (tile.href) {
              return (
                <Link
                  key={tile.key}
                  href={tile.href}
                  className="flex min-w-0 flex-col items-center active:scale-95"
                >
                  {inner}
                </Link>
              );
            }

            if (!onSelectCategory && tile.categorySlug) {
              const target = cityActive
                ? `/classifieds?category=${tile.categorySlug}&location=${encodeURIComponent(selectedCity)}`
                : `/classifieds?category=${tile.categorySlug}`;
              return (
                <Link
                  key={tile.key}
                  href={target}
                  className="flex min-w-0 flex-col items-center active:scale-95"
                >
                  {inner}
                </Link>
              );
            }

            return (
              <button
                key={tile.key}
                type="button"
                onClick={() => handleTileClick(tile)}
                className="flex min-w-0 flex-col items-center active:scale-95"
              >
                {inner}
              </button>
            );
          })}
        </div>
      </section>

      {/* D. Compact Horizontal Advertisement Banner */}
      <section className="border-b-[6px] border-[#F2F4F7] bg-white px-3 py-2.5">
        <Link
          href={bannerHref}
          className="relative flex h-[82px] w-full items-center overflow-hidden rounded-xl bg-gradient-to-r from-[#07165B] via-[#0879E8] to-[#0B8DF5] shadow-sm min-[390px]:h-[90px]"
        >
          <img
            src={resolveMediaUrl(bannerImage, "/images/banners/hero-slide-1.jpg")}
            alt={bannerTitle}
            className="absolute inset-0 h-full w-full object-cover object-right opacity-90"
          />
          <div className="pointer-events-none absolute inset-y-0 left-0 w-[78%] bg-gradient-to-r from-[#07165B]/95 via-[#07165B]/75 to-transparent" />
          <div className="relative z-10 flex max-w-[76%] flex-col justify-center px-3 py-1.5 text-white">
            <span className="inline-flex w-fit rounded bg-[#FFD900] px-1.5 py-0.5 text-[8.5px] font-black uppercase tracking-wider text-[#07165B]">
              {bannerBadge}
            </span>
            <p className="mt-1 line-clamp-1 text-[13px] font-extrabold leading-tight">
              {bannerTitle}
            </p>
            <span className="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-[#FF6500] px-2.5 py-0.5 text-[9.5px] font-extrabold text-white">
              {bannerCta} <ArrowRight className="h-2.5 w-2.5" />
            </span>
          </div>
        </Link>
      </section>

      {/* E. Real Classified Listings – OLX Horizontal 40% / 60% Layout */}
      <section className="bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="truncate text-[14.5px] font-extrabold text-[#07165B]">
              {catActive ? activeCategoryName : "Fresh Recommendations"}
            </h2>
            {(catActive || cityActive) && onClearFilters && (
              <button
                type="button"
                onClick={onClearFilters}
                className="shrink-0 rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-bold text-[#0879E8]"
              >
                Reset
              </button>
            )}
          </div>
          <span className="shrink-0 text-[11px] font-semibold text-slate-500">
            {ads.length} ads{cityActive ? ` • ${selectedCity}` : ""}
          </span>
        </div>

        {isLoading && ads.length === 0 ? (
          <div className="space-y-2.5 p-3">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-[104px] animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : ads.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-sm font-extrabold text-[#07165B]">No matching ads found</p>
            <p className="mt-1 text-xs text-slate-500">
              Try another category or location, or post a free ad right now.
            </p>
            <div className="mt-4 flex justify-center gap-2">
              {onClearFilters && (
                <button
                  type="button"
                  onClick={onClearFilters}
                  className="rounded-full border border-[#0879E8]/30 bg-[#E7F6FF] px-4 py-2 text-xs font-bold text-[#07165B]"
                >
                  Show All Ads
                </button>
              )}
              <Link
                href="/classifieds/post"
                className="inline-flex items-center gap-1 rounded-full bg-[#FF6500] px-4 py-2 text-xs font-extrabold text-white"
              >
                <PlusCircle className="h-3.5 w-3.5" /> Post Ad
              </Link>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-slate-200/80">
            {ads.map((ad) => {
              const cond = getConditionMeta(ad.condition);
              const isSaved = savedIds.includes(ad.id);
              return (
                <Link
                  key={ad.id}
                  href={`/classifieds/${ad.slug || ad.id}`}
                  className="flex gap-3 bg-white px-3 py-2.5 transition active:bg-[#F7FBFF]"
                >
                  {/* Left Image (~40% width) */}
                  <div className="relative aspect-[4/3] w-[40%] shrink-0 overflow-hidden rounded-lg bg-slate-100">
                    <img
                      src={resolveMediaUrl(ad.primary_image, "/images/placeholders/shopping.png")}
                      alt={ad.title}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    {ad.is_featured ? (
                      <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-0.5 rounded bg-[#FFD900] px-1.5 py-0.5 text-[8.5px] font-black uppercase text-[#07165B] shadow-sm">
                        <Sparkles className="h-2.5 w-2.5" /> Featured
                      </span>
                    ) : (
                      <span
                        className={`absolute left-1.5 top-1.5 rounded border px-1.5 py-0.5 text-[8.5px] font-extrabold uppercase ${cond.badgeClass}`}
                      >
                        {cond.label}
                      </span>
                    )}
                  </div>

                  {/* Right Details (~60% width) */}
                  <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                    <div>
                      <div className="flex items-start justify-between gap-1.5">
                        <span className="text-[18px] font-black leading-tight tracking-tight text-[#16A34A]">
                          {formatINR(ad.price)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onToggleSave(ad.id);
                          }}
                          aria-label={isSaved ? "Remove from wishlist" : "Add to wishlist"}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-50 active:scale-90"
                        >
                          <Heart
                            className={`h-4 w-4 ${
                              isSaved ? "fill-[#FF6500] text-[#FF6500]" : "text-slate-500"
                            }`}
                          />
                        </button>
                      </div>

                      <h3 className="mt-0.5 line-clamp-2 text-[12.5px] font-semibold leading-[1.3] text-slate-900">
                        {ad.title}
                      </h3>

                      {ad.seller_verified && (
                        <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-[#0879E8]">
                          <BadgeCheck className="h-3 w-3 shrink-0" />
                          <span className="truncate">{ad.seller_name}</span>
                        </div>
                      )}
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[10.5px] text-slate-500">
                      <span className="inline-flex min-w-0 items-center gap-0.5 truncate">
                        <MapPin className="h-3 w-3 shrink-0 text-[#FF6500]" />
                        <span className="truncate">{ad.location}</span>
                      </span>
                      <span className="shrink-0 font-medium text-slate-400">
                        {formatRelativeDate(ad.created_at)}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* See All Categories Bottom Sheet */}
      {allCatsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="All categories"
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#07165B]/50 backdrop-blur-[1px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAllCatsOpen(false);
          }}
        >
          <div className="max-h-[82vh] w-full overflow-y-auto rounded-t-[24px] bg-white p-4 pb-8 shadow-2xl">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200" />
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-[#07165B]">
                All Categories ({CLASSIFIED_CATEGORIES.length + 1})
              </h3>
              <button
                type="button"
                onClick={() => setAllCatsOpen(false)}
                aria-label="Close categories"
                className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2.5">
              {CLASSIFIED_CATEGORIES.map((cat) => {
                const active = selectedCategory === cat.slug;
                const inner = (
                  <>
                    <ClassifiedCategoryIcon
                      icon={cat.icon}
                      className={`h-6 w-6 ${active ? "text-[#0879E8]" : "text-[#07165B]"}`}
                    />
                    <span className="mt-2 line-clamp-2 text-[10.5px] font-bold leading-tight text-[#07165B]">
                      {cat.name}
                    </span>
                  </>
                );
                if (onSelectCategory) {
                  return (
                    <button
                      key={cat.slug}
                      type="button"
                      onClick={() => {
                        onSelectCategory(cat.slug);
                        setAllCatsOpen(false);
                      }}
                      className={`flex flex-col items-center rounded-2xl border p-3 text-center transition ${
                        active ? "border-[#0879E8] bg-[#E7F6FF]" : "border-slate-100 bg-[#F2F4F7]"
                      }`}
                    >
                      {inner}
                    </button>
                  );
                }
                return (
                  <Link
                    key={cat.slug}
                    href={`/classifieds?category=${cat.slug}`}
                    onClick={() => setAllCatsOpen(false)}
                    className="flex flex-col items-center rounded-2xl border border-slate-100 bg-[#F2F4F7] p-3 text-center transition hover:border-[#0879E8]"
                  >
                    {inner}
                  </Link>
                );
              })}
              <Link
                href="/services"
                onClick={() => setAllCatsOpen(false)}
                className="flex flex-col items-center rounded-2xl border border-slate-100 bg-[#F2F4F7] p-3 text-center transition hover:border-[#0879E8]"
              >
                <Wrench className="h-6 w-6 text-[#7E22CE]" />
                <span className="mt-2 text-[10.5px] font-bold leading-tight text-[#07165B]">
                  Services
                </span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
