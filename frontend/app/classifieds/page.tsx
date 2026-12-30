"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Phone,
  PlusCircle,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Tag,
  X,
} from "lucide-react";
import { ClassifiedCard, ClassifiedCategoryIcon } from "@/components/classifieds/ClassifiedCard";
import { MobileClassifiedsView } from "@/components/classifieds/MobileClassifiedsView";
import { useSelectedCity } from "@/lib/location";
import {
  buildWhatsAppUrl,
  CLASSIFIED_CATEGORIES,
  CLASSIFIED_CONDITIONS,
  DEMO_CLASSIFIED_ADS,
} from "@/data/demo/classifieds";
import { api } from "@/lib/api";
import { formatINR, INDIAN_CITIES, resolveMediaUrl } from "@/lib/utilities";
import type { ClassifiedAd, ClassifiedCategory } from "@/types/dealbay";

const PRICE_PRESETS = [
  { label: "Any Price", min: "", max: "" },
  { label: "Under ₹5,000", min: "", max: "5000" },
  { label: "₹5k – ₹25k", min: "5000", max: "25000" },
  { label: "₹25k – ₹1L", min: "25000", max: "100000" },
  { label: "Above ₹1L", min: "100000", max: "" },
];

function ClassifiedsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState(searchParams.get("search") || "");
  const [locationInput, setLocationInput] = useState(searchParams.get("location") || "");
  const [category, setCategory] = useState(searchParams.get("category") || "all");
  const [condition, setCondition] = useState(searchParams.get("condition") || "all");
  const [minPrice, setMinPrice] = useState(searchParams.get("min_price") || "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("max_price") || "");
  const [sort, setSort] = useState(searchParams.get("sort") || "newest");
  const [activeSearch, setActiveSearch] = useState(searchParams.get("search") || "");
  const [activeLocation, setActiveLocation] = useState(searchParams.get("location") || "");
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);
  const [selectedCity, setSelectedCity] = useSelectedCity();

  // Keep mobile header location picker synced with /classifieds query
  useEffect(() => {
    const urlLoc = searchParams.get("location") || "";
    if (urlLoc && urlLoc !== selectedCity) {
      setSelectedCity(urlLoc);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const effectiveLocation =
    activeLocation.trim() || (selectedCity && selectedCity !== "All India" ? selectedCity : "");

  // Contact Seller Modal state
  const [contactAd, setContactAd] = useState<ClassifiedAd | null>(null);
  const [revealPhone, setRevealPhone] = useState(false);
  const [msgText, setMsgText] = useState("");
  const [msgStatus, setMsgStatus] = useState("");
  const [msgErr, setMsgErr] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);

  const { data: categories = CLASSIFIED_CATEGORIES } = useQuery({
    queryKey: ["classified-categories"],
    queryFn: () => api.get<ClassifiedCategory[]>("/classifieds/categories/", { skipAuth: true }),
    initialData: CLASSIFIED_CATEGORIES,
  });

  const apiQs = useMemo(() => {
    const p = new URLSearchParams();
    if (activeSearch.trim()) p.set("search", activeSearch.trim());
    if (category && category !== "all") p.set("category", category);
    if (effectiveLocation) p.set("location", effectiveLocation);
    if (condition && condition !== "all") p.set("condition", condition);
    if (minPrice) p.set("min_price", minPrice);
    if (maxPrice) p.set("max_price", maxPrice);
    if (sort) p.set("sort", sort);
    return p.toString();
  }, [activeSearch, category, effectiveLocation, condition, minPrice, maxPrice, sort]);

  const { data: adsData, isLoading } = useQuery({
    queryKey: ["classified-ads", apiQs],
    queryFn: () =>
      api.get<{ results: ClassifiedAd[]; count: number }>(`/classifieds/ads/?${apiQs}`, {
        skipAuth: true,
      }),
    placeholderData: (prev) => prev ?? { results: DEMO_CLASSIFIED_ADS, count: DEMO_CLASSIFIED_ADS.length },
  });

  const { data: savedData } = useQuery({
    queryKey: ["classified-saved"],
    queryFn: () => api.get<{ saved_ids: number[] }>("/classifieds/saved/"),
  });

  const ads = adsData?.results || [];
  const savedIds = savedData?.saved_ids || [];

  const syncUrl = (next: {
    search?: string;
    category?: string;
    location?: string;
    condition?: string;
    min_price?: string;
    max_price?: string;
    sort?: string;
  }) => {
    const p = new URLSearchParams();
    if (next.search) p.set("search", next.search);
    if (next.category && next.category !== "all") p.set("category", next.category);
    if (next.location) p.set("location", next.location);
    if (next.condition && next.condition !== "all") p.set("condition", next.condition);
    if (next.min_price) p.set("min_price", next.min_price);
    if (next.max_price) p.set("max_price", next.max_price);
    if (next.sort && next.sort !== "newest") p.set("sort", next.sort);
    const qs = p.toString();
    router.replace(qs ? `/classifieds?${qs}` : "/classifieds", { scroll: false });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const s = searchInput.trim();
    const l = locationInput.trim();
    setActiveSearch(s);
    setActiveLocation(l);
    syncUrl({ search: s, category, location: l, condition, min_price: minPrice, max_price: maxPrice, sort });
  };

  const selectCategory = (slug: string) => {
    setCategory(slug);
    syncUrl({ search: activeSearch, category: slug, location: activeLocation, condition, min_price: minPrice, max_price: maxPrice, sort });
  };

  const clearAllFilters = () => {
    setSearchInput("");
    setLocationInput("");
    setActiveSearch("");
    setActiveLocation("");
    setSelectedCity("All India");
    setCategory("all");
    setCondition("all");
    setMinPrice("");
    setMaxPrice("");
    setSort("newest");
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", "/classifieds");
    }
    router.replace("/classifieds", { scroll: false });
  };

  const handleToggleSave = async (adId: number) => {
    try {
      const res = await api.post<{ saved: boolean; saved_ids: number[] }>("/classifieds/saved/", { ad_id: adId });
      queryClient.setQueryData(["classified-saved"], { saved_ids: res.saved_ids });
    } catch {
      router.push("/login?next=/classifieds");
    }
  };

  const openContactModal = (ad: ClassifiedAd) => {
    setContactAd(ad);
    setRevealPhone(false);
    setMsgText(`Hi ${ad.seller_name}, I'm interested in "${ad.title}" listed for ${formatINR(ad.price)}. Is it still available?`);
    setMsgStatus("");
    setMsgErr("");
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactAd) return;
    setSendingMsg(true);
    setMsgErr("");
    setMsgStatus("");
    try {
      const res = await api.post<{ detail: string }>(`/classifieds/ads/${contactAd.id}/contact/`, {
        message: msgText,
      });
      setMsgStatus(res.detail || "Message sent to the seller!");
      setRevealPhone(true);
    } catch (err: unknown) {
      setMsgErr(err instanceof Error ? err.message : "Could not send message. Please try again.");
    } finally {
      setSendingMsg(false);
    }
  };

  const hasActiveFilters =
    Boolean(activeSearch) ||
    Boolean(activeLocation) ||
    category !== "all" ||
    condition !== "all" ||
    Boolean(minPrice) ||
    Boolean(maxPrice);

  const activeCategoryName =
    category === "all"
      ? "All Categories"
      : categories.find((c) => c.slug === category)?.name || "Filtered Category";

  return (
    <div className="min-h-screen bg-white pb-4 md:pb-12">
      {/* Dedicated OLX India Mobile Structure (< 768px) — Zero desktop hero/search/cards! */}
      <MobileClassifiedsView
        ads={ads}
        isLoading={isLoading}
        savedIds={savedIds}
        selectedCategory={category}
        selectedCity={effectiveLocation || "All India"}
        bannerBadge="DealBay Classifieds"
        bannerTitle="Sell Old Items Fast — Post Free Ads"
        bannerImage="/images/banners/hero-slide-1.jpg"
        bannerHref="/classifieds/post"
        bannerCta="Post Free Ad"
        onSelectCategory={selectCategory}
        onClearFilters={clearAllFilters}
        onToggleSave={handleToggleSave}
      />

      {/* Existing Desktop & Tablet Classifieds Layout (>= 768px — completely unchanged) */}
      <div className="hidden md:block">
      {/* Clean OLX-inspired Hero & Search Header */}
      <section className="border-b border-slate-100 bg-gradient-to-b from-[#EFF8FF] via-[#F7FBFF] to-white pb-6 pt-5 sm:pb-8 sm:pt-7">
        <div className="dealbay-container">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0879E8]/20 bg-white px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#0879E8] shadow-sm">
                <Tag className="h-3.5 w-3.5 text-[#FF6500]" /> DealBay Classifieds India
              </span>
              <h1 className="mt-2.5 text-2xl font-black tracking-tight text-[#07165B] sm:text-3xl lg:text-4xl">
                Buy &amp; Sell <span className="text-[#0879E8]">New &amp; Used</span> Near You
              </h1>
              <p className="mt-1.5 max-w-2xl text-xs font-medium text-slate-600 sm:text-sm">
                Direct local deals across Mobiles, Cars &amp; Bikes, Electronics, Furniture, Property &amp; more. Zero commission, instant WhatsApp &amp; direct seller contact.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              <Link
                href="/classifieds/post"
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#FF7A00] to-[#FF5500] px-6 py-3 text-sm font-extrabold text-white shadow-[0_6px_18px_rgba(255,101,0,0.3)] transition hover:-translate-y-0.5 hover:brightness-105"
              >
                <PlusCircle className="h-4 w-4 stroke-[2.4]" /> Post Your Ad
              </Link>
            </div>
          </div>

          {/* Search Bar: Name + Category + Location */}
          <form
            onSubmit={handleSearchSubmit}
            className="mt-5 grid grid-cols-1 gap-2.5 rounded-[22px] border border-[#0879E8]/20 bg-white p-2.5 shadow-[0_8px_24px_rgba(7,22,91,0.07)] sm:grid-cols-12 sm:p-3"
          >
            <div className="relative flex items-center sm:col-span-5">
              <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#0879E8]" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search mobiles, laptops, cars, sofa, books..."
                aria-label="Search classified products"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-3 text-sm font-medium text-[#07165B] placeholder:text-slate-400 focus:border-[#0879E8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0879E8]/20"
              />
            </div>

            <div className="sm:col-span-3">
              <select
                value={category}
                onChange={(e) => selectCategory(e.target.value)}
                aria-label="Select category"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm font-medium text-[#07165B] focus:border-[#0879E8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0879E8]/20"
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative flex items-center sm:col-span-2">
              <MapPin className="pointer-events-none absolute left-3 h-4 w-4 text-[#FF6500]" />
              <input
                type="text"
                list="classified-cities-list"
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                placeholder="City / Area"
                aria-label="Filter by location"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-3 text-sm font-medium text-[#07165B] placeholder:text-slate-400 focus:border-[#0879E8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0879E8]/20"
              />
              <datalist id="classified-cities-list">
                {INDIAN_CITIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <button
              type="submit"
              className="flex items-center justify-center gap-2 rounded-xl bg-[#0879E8] px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#07165B] sm:col-span-2"
            >
              <Search className="h-4 w-4" />
              <span>Search</span>
            </button>
          </form>

          {/* Trust micro-badges */}
          <div className="mt-4 flex flex-wrap items-center gap-4 text-[11.5px] font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-[#0879E8]" /> Free Ad Posting
            </span>
            <span className="inline-flex items-center gap-1.5">
              <BadgeCheck className="h-4 w-4 text-[#0879E8]" /> Verified Local Sellers
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MessageCircle className="h-4 w-4 text-[#FF6500]" /> Instant WhatsApp &amp; Call
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[#0879E8]" /> 12 India-wide Categories
            </span>
          </div>
        </div>
      </section>

      {/* Browse by Category Grid (12 exact categories) */}
      <section className="dealbay-container mt-7">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-[#07165B] sm:text-xl">Browse by Category</h2>
          {category !== "all" && (
            <button
              type="button"
              onClick={() => selectCategory("all")}
              className="text-xs font-bold text-[#0879E8] hover:underline"
            >
              Show All Categories
            </button>
          )}
        </div>

        <div className="mt-3.5 grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6 lg:gap-3">
          {categories.map((cat) => {
            const active = category === cat.slug;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => selectCategory(active ? "all" : cat.slug)}
                className={`group flex flex-col items-center justify-center rounded-2xl border p-3 text-center transition-all duration-150 ${
                  active
                    ? "border-[#0879E8] bg-[#E7F6FF] shadow-sm ring-2 ring-[#0879E8]/20"
                    : "border-slate-200/90 bg-white hover:-translate-y-0.5 hover:border-[#0879E8]/50 hover:bg-[#F7FBFF]"
                }`}
              >
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${
                    active
                      ? "bg-[#0879E8] text-white shadow-sm"
                      : "bg-[#EFF8FF] text-[#0879E8] group-hover:bg-[#FF6500] group-hover:text-white"
                  }`}
                >
                  <ClassifiedCategoryIcon icon={cat.icon} className="h-5 w-5" />
                </div>
                <span
                  className={`mt-2 line-clamp-2 text-[11px] font-bold leading-tight sm:text-xs ${
                    active ? "text-[#07165B]" : "text-slate-700 group-hover:text-[#07165B]"
                  }`}
                >
                  {cat.name}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Featured Ads & Nearby Ads Showcase (desktop, unfiltered) */}
      {!hasActiveFilters && ads.length > 0 && (
        <section className="dealbay-container mt-8 space-y-8">
          {ads.some((a) => a.is_featured) && (
            <div>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold text-[#07165B] sm:text-xl">
                    Featured Ads
                    <span className="ml-2 rounded-full bg-[#FFD900] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#07165B]">
                      Promoted
                    </span>
                  </h2>
                  <p className="text-xs text-slate-500">Top-promoted listings across India</p>
                </div>
                <Link
                  href="/classifieds/post"
                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FF7A00] to-[#FF5500] px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:brightness-105"
                >
                  <PlusCircle className="h-3.5 w-3.5" /> Post Free Ad
                </Link>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {ads
                  .filter((a) => a.is_featured)
                  .slice(0, 4)
                  .map((ad) => (
                    <ClassifiedCard
                      key={`feat-${ad.id}`}
                      ad={ad}
                      isSaved={savedIds.includes(ad.id)}
                      onToggleSave={handleToggleSave}
                      onContact={openContactModal}
                    />
                  ))}
              </div>
            </div>
          )}

          {effectiveLocation && ads.some((a) => a.city.toLowerCase() === effectiveLocation.toLowerCase()) && (
            <div>
              <h2 className="flex items-center gap-1.5 text-lg font-extrabold text-[#07165B] sm:text-xl">
                <MapPin className="h-5 w-5 text-[#FF6500]" /> Nearby Ads in {effectiveLocation}
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {ads
                  .filter((a) => a.city.toLowerCase() === effectiveLocation.toLowerCase())
                  .slice(0, 4)
                  .map((ad) => (
                    <ClassifiedCard
                      key={`near-${ad.id}`}
                      ad={ad}
                      isSaved={savedIds.includes(ad.id)}
                      onToggleSave={handleToggleSave}
                      onContact={openContactModal}
                    />
                  ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Main Content: Filters + Listings Grid */}
      <section className="dealbay-container mt-8">
        {/* Mobile filter toggle + results header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-extrabold text-[#07165B] sm:text-xl">
              {hasActiveFilters ? activeCategoryName : "Latest Ads"}
              <span className="ml-2 rounded-full bg-[#E7F6FF] px-2.5 py-0.5 text-xs font-extrabold text-[#0879E8]">
                {ads.length} {ads.length === 1 ? "ad" : "ads"}
              </span>
            </h2>
            {hasActiveFilters && (
              <p className="mt-1 text-xs text-slate-500">
                Showing filtered results
                {activeSearch ? ` for "${activeSearch}"` : ""}
                {activeLocation ? ` in ${activeLocation}` : ""}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowFiltersMobile((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-[#07165B] hover:border-[#0879E8] lg:hidden"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#0879E8]" />
              Filters
            </button>

            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                syncUrl({ search: activeSearch, category, location: activeLocation, condition, min_price: minPrice, max_price: maxPrice, sort: e.target.value });
              }}
              aria-label="Sort listings"
              className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-[#07165B] focus:border-[#0879E8] focus:outline-none"
            >
              <option value="newest">Newest First</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="popular">Most Viewed</option>
            </select>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Sidebar Filters */}
          <aside className={`${showFiltersMobile ? "block" : "hidden"} lg:col-span-3 lg:block`}>
            <div className="sticky top-28 space-y-5 rounded-[22px] border border-slate-200/90 bg-white p-5 shadow-[0_4px_16px_rgba(7,22,91,0.04)]">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#07165B]">
                  <SlidersHorizontal className="h-4 w-4 text-[#0879E8]" /> Filters
                </h3>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="text-xs font-bold text-[#FF6500] hover:underline"
                  >
                    Clear All
                  </button>
                )}
              </div>

              {/* Condition Filter */}
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Condition
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCondition("all");
                      syncUrl({ search: activeSearch, category, location: activeLocation, condition: "all", min_price: minPrice, max_price: maxPrice, sort });
                    }}
                    className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                      condition === "all"
                        ? "border-[#0879E8] bg-[#0879E8] text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:border-[#0879E8]"
                    }`}
                  >
                    All
                  </button>
                  {CLASSIFIED_CONDITIONS.map((c) => {
                    const active = condition === c.value;
                    return (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => {
                          setCondition(c.value);
                          syncUrl({ search: activeSearch, category, location: activeLocation, condition: c.value, min_price: minPrice, max_price: maxPrice, sort });
                        }}
                        className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                          active
                            ? "border-[#0879E8] bg-[#0879E8] text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:border-[#0879E8]"
                        }`}
                      >
                        {c.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Price Range Filter */}
              <div className="border-t border-slate-100 pt-4">
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Price Range (₹)
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min="0"
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                    placeholder="Min ₹"
                    aria-label="Minimum price"
                    className="dealbay-input py-2 text-xs"
                  />
                  <input
                    type="number"
                    min="0"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    placeholder="Max ₹"
                    aria-label="Maximum price"
                    className="dealbay-input py-2 text-xs"
                  />
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {PRICE_PRESETS.map((preset) => {
                    const active = minPrice === preset.min && maxPrice === preset.max;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setMinPrice(preset.min);
                          setMaxPrice(preset.max);
                          syncUrl({ search: activeSearch, category, location: activeLocation, condition, min_price: preset.min, max_price: preset.max, sort });
                        }}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                          active
                            ? "bg-[#FF6500] text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-[#E7F6FF] hover:text-[#0879E8]"
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick Locations */}
              <div className="border-t border-slate-100 pt-4">
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Popular Cities
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {["Hyderabad", "Bengaluru", "Chennai", "Mumbai", "Pune", "Delhi", "Ahmedabad", "Kochi"].map((c) => {
                    const active = activeLocation.toLowerCase() === c.toLowerCase();
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => {
                          const nextLoc = active ? "" : c;
                          setLocationInput(nextLoc);
                          setActiveLocation(nextLoc);
                          syncUrl({ search: activeSearch, category, location: nextLoc, condition, min_price: minPrice, max_price: maxPrice, sort });
                        }}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                          active
                            ? "bg-[#0879E8] text-white"
                            : "bg-[#EFF8FF] text-[#07165B] hover:bg-[#0879E8] hover:text-white"
                        }`}
                      >
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sell CTA card */}
              <div className="rounded-2xl bg-gradient-to-br from-[#07165B] to-[#0879E8] p-4 text-white">
                <h4 className="text-sm font-extrabold">Have something to sell?</h4>
                <p className="mt-1 text-[11.5px] leading-relaxed text-blue-100">
                  Post a free ad in under 60 seconds and reach buyers in your city directly.
                </p>
                <Link
                  href="/classifieds/post"
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#FF6500] px-4 py-2 text-xs font-extrabold text-white transition hover:brightness-110"
                >
                  <PlusCircle className="h-3.5 w-3.5" /> Post Your Ad Free
                </Link>
              </div>
            </div>
          </aside>

          {/* Listings Grid */}
          <div className="lg:col-span-9">
            {isLoading && ads.length === 0 ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="h-80 animate-pulse rounded-[20px] border border-slate-100 bg-slate-100" />
                ))}
              </div>
            ) : ads.length === 0 ? (
              <div className="rounded-[24px] border border-dashed border-slate-300 bg-[#F7FBFF] px-6 py-14 text-center">
                <Tag className="mx-auto h-10 w-10 text-[#0879E8]/60" />
                <h3 className="mt-3 text-lg font-extrabold text-[#07165B]">No matching ads found</h3>
                <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
                  Try widening your price range, clearing the city filter, or be the first to post an ad in this category!
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="dealbay-btn-secondary bg-white"
                  >
                    Clear All Filters
                  </button>
                  <Link href="/classifieds/post" className="dealbay-btn-orange">
                    <PlusCircle className="h-4 w-4" /> Post Your Ad
                  </Link>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {ads.map((ad) => (
                  <ClassifiedCard
                    key={ad.id}
                    ad={ad}
                    isSaved={savedIds.includes(ad.id)}
                    onToggleSave={handleToggleSave}
                    onContact={openContactModal}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
      </div>

      {/* Contact Seller Modal */}
      {contactAd && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-seller-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#07165B]/55 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setContactAd(null);
          }}
        >
          <div className="relative w-full max-w-lg rounded-[24px] bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setContactAd(null)}
              aria-label="Close contact dialog"
              className="absolute right-4 top-4 rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-[#07165B]"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 id="contact-seller-title" className="pr-8 text-lg font-extrabold text-[#07165B]">
              Contact Seller
            </h3>

            <div className="mt-3 flex items-center gap-3 rounded-2xl border border-slate-200 bg-[#F7FBFF] p-3">
              <img
                src={resolveMediaUrl(contactAd.primary_image, "/images/placeholders/shopping.png")}
                alt={contactAd.title}
                className="h-14 w-16 shrink-0 rounded-xl object-cover"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#07165B]">{contactAd.title}</p>
                <p className="text-base font-black text-[#0879E8]">{formatINR(contactAd.price)}</p>
                <p className="text-xs text-slate-500">
                  {contactAd.seller_name} • {contactAd.location}
                </p>
              </div>
            </div>

            {/* Call & WhatsApp Buttons */}
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {revealPhone ? (
                <a
                  href={`tel:+91${contactAd.seller_phone.replace(/\D/g, "").slice(-10)}`}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#07165B] px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-[#0879E8]"
                >
                  <Phone className="h-4 w-4" /> +91 {contactAd.seller_phone.slice(-10)}
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => setRevealPhone(true)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0879E8] px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-[#07165B]"
                >
                  <Phone className="h-4 w-4" /> Show Phone Number
                </button>
              )}

              <a
                href={buildWhatsAppUrl(contactAd.seller_phone, contactAd.title, formatINR(contactAd.price))}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF6500] px-4 py-2.5 text-sm font-extrabold text-white transition hover:brightness-105"
              >
                <MessageCircle className="h-4 w-4" /> Chat on WhatsApp
              </a>
            </div>

            <form onSubmit={handleSendMessage} className="mt-4 space-y-3 border-t border-slate-100 pt-4">
              <label className="block text-xs font-extrabold text-[#07165B]">
                Or send a quick message
              </label>
              <textarea
                rows={3}
                required
                value={msgText}
                onChange={(e) => setMsgText(e.target.value)}
                className="dealbay-input text-sm"
                placeholder="Write your question or offer..."
              />
              {msgStatus && (
                <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">
                  {msgStatus}
                </p>
              )}
              {msgErr && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                  {msgErr}
                </p>
              )}
              <button
                type="submit"
                disabled={sendingMsg}
                className="dealbay-btn-primary w-full"
              >
                {sendingMsg ? "Sending..." : "Send Message to Seller"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ClassifiedsPage() {
  return (
    <Suspense
      fallback={
        <div className="dealbay-container py-12 text-center text-sm font-medium text-slate-500">
          Loading DealBay Classifieds Marketplace...
        </div>
      }
    >
      <ClassifiedsContent />
    </Suspense>
  );
}
