"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  MapPin,
  PlusCircle,
  Shield,
  Star,
} from "lucide-react";
import { getStaticHomepageData } from "@/data/demo/homepage";
import {
  CLASSIFIED_CATEGORIES,
  DEMO_CLASSIFIED_ADS,
  formatRelativeDate,
} from "@/data/demo/classifieds";
import { api } from "@/lib/api";
import { USE_STATIC_DATA } from "@/lib/config";
import { formatINR, formatSalaryLPA, resolveMediaUrl } from "@/lib/utilities";
import { PostAdModal } from "@/components/modals/PostAdModal";
import { DEALBAY_SERVICES } from "@/data/servicesNav";
import { ServiceCard } from "@/components/common/ServiceCard";
import { MobileHomeView } from "@/components/home/MobileHomeView";
import type {
  Advertisement,
  BusinessProfile,
  ClassifiedAd,
  Course,
  Job,
  MatrimonyProfile,
  Product,
  ServiceItem,
} from "@/types/dealbay";

interface HomepageData {
  popular_categories: { id: number; name: string; slug: string; icon: string }[];
  trending_products: Product[];
  latest_classifieds?: ClassifiedAd[];
  featured_businesses: BusinessProfile[];
  latest_jobs: Job[];
  featured_matrimony: MatrimonyProfile[];
  popular_services: ServiceItem[];
  trending_courses: Course[];
  advertisements: Advertisement[];
}

const HERO_SLIDES = [
  {
    id: 0,
    line1: "Buy & Sell",
    line2: "Near You",
    pill: "Classifieds • Jobs • B2B • Services",
    subtitle: "OLX-style local classifieds to buy & sell new or used mobiles, cars, furniture, property & more — plus B2B, Jobs, Matrimony, Services & Learning.",
    ctaLabel: "Browse Classifieds",
    ctaHref: "/classifieds",
    image: "/images/banners/hero-slide-1.jpg",
    alt: "Smiling Indian user browsing DealBay Classifieds",
  },
  {
    id: 1,
    line1: "Grow Your",
    line2: "Business Fast",
    pill: "B2B • Wholesale • Bulk Orders",
    subtitle: "Connect directly with verified Indian manufacturers, compare MOQ pricing & request GST quotations.",
    ctaLabel: "Explore B2B",
    ctaHref: "/b2b",
    image: "/images/banners/hero-slide-2.jpg",
    alt: "Indian business owner holding laptop and packages on DealBay B2B",
  },
  {
    id: 2,
    line1: "Learn Skills",
    line2: "Build Careers",
    pill: "Courses • Jobs • Certifications",
    subtitle: "Upskill with practical online courses, earn certifications, and apply to verified Indian employers.",
    ctaLabel: "Start Learning",
    ctaHref: "/education",
    image: "/images/banners/hero-slide-3.jpg",
    alt: "Indian professional with headphones and tablet learning on DealBay",
  },
];

export function HomepageClient({ initialData }: { initialData: HomepageData | null }) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [postOpen, setPostOpen] = useState(false);

  const staticHome = getStaticHomepageData();

  const { data: apiData } = useQuery({
    queryKey: ["homepage-aggregate"],
    queryFn: () => api.get<HomepageData>("/homepage/", { skipAuth: true }),
    initialData: initialData ?? staticHome,
    enabled: !USE_STATIC_DATA,
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5500);
    return () => clearInterval(timer);
  }, []);

  const data = USE_STATIC_DATA ? staticHome : apiData || initialData || staticHome;
  const pickNonEmpty = <T,>(arr: T[] | undefined | null, fallback: T[]): T[] =>
    arr && arr.length > 0 ? arr : fallback;

  const latestClassifieds = pickNonEmpty(
    (data as HomepageData | undefined)?.latest_classifieds,
    DEMO_CLASSIFIED_ADS
  );
  const featuredClassifieds = latestClassifieds.filter((a) => a.is_featured).slice(0, 4);
  const businesses = pickNonEmpty(data?.featured_businesses, staticHome.featured_businesses);
  const jobs = pickNonEmpty(data?.latest_jobs, staticHome.latest_jobs);
  const matrimony = pickNonEmpty(data?.featured_matrimony, staticHome.featured_matrimony);
  const services = pickNonEmpty(data?.popular_services, staticHome.popular_services);
  const courses = pickNonEmpty(data?.trending_courses, staticHome.trending_courses);
  const ads = pickNonEmpty(data?.advertisements, staticHome.advertisements);

  const activeSlide = HERO_SLIDES[slideIdx];

  return (
    <div className="bg-white pb-0 md:bg-[#F7F9FC] md:pb-8">
      {/* Dedicated OLX-Inspired Mobile Homepage (< 768px) */}
      <MobileHomeView ads={ads} />

      {/* Existing Desktop & Tablet Homepage (>= 768px — completely unchanged) */}
      <div className="hidden md:block">
      {/* Promotional Hero Banner Section */}
      <section className="mx-auto w-full max-w-7xl px-3.5 pt-2 sm:px-6 sm:pt-5 lg:px-8">
        <div className="relative overflow-hidden rounded-[20px] bg-gradient-to-br from-[#0B8DF5] via-[#0879E8] to-[#044AB2] shadow-[0_8px_24px_rgba(8,121,232,0.26)] md:rounded-[26px]">
          {/* Right-aligned studio promotional photo */}
          <img
            src={activeSlide.image}
            alt={activeSlide.alt}
            className="absolute inset-0 h-full w-full object-cover object-[76%_center] transition-opacity duration-500 sm:object-right"
          />

          {/* Smooth left-side blue gradient overlay so white text & yellow pill stay crisp while keeping the subject & phone clear */}
          <div className="pointer-events-none absolute inset-y-0 left-0 w-[62%] bg-gradient-to-r from-[#055CC2] via-[#0879E8]/85 to-transparent sm:w-[55%]" />

          {/* Banner Foreground Content */}
          <div className="relative z-10 flex min-h-[156px] items-center px-4 py-4 sm:min-h-[210px] sm:px-8 md:min-h-[290px] md:px-12 lg:min-h-[330px]">
            <div className="max-w-[63%] sm:max-w-[58%] md:max-w-lg">
              <h1 className="text-[22px] font-black italic leading-[1.12] tracking-tight text-white drop-shadow-sm min-[390px]:text-[25px] sm:text-4xl lg:text-5xl">
                {activeSlide.line1}
                <br />
                {activeSlide.line2}
              </h1>

              <div className="mt-2.5 inline-flex items-center rounded-full bg-[#FFD900] px-3 py-1 text-[10.5px] font-extrabold text-[#07165B] shadow-sm min-[390px]:text-[11.5px] sm:mt-4 sm:px-4 sm:py-1.5 sm:text-sm">
                {activeSlide.pill}
              </div>

              {/* Desktop-only descriptive subtitle and CTA row */}
              <p className="mt-3 hidden max-w-md text-sm font-medium leading-relaxed text-blue-50 md:block">
                {activeSlide.subtitle}
              </p>

              <div className="mt-5 hidden flex-wrap items-center gap-3 md:flex">
                <Link
                  href={activeSlide.ctaHref}
                  className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-extrabold text-[#07165B] shadow-md transition hover:bg-[#FFD900]"
                >
                  {activeSlide.ctaLabel} <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => setPostOpen(true)}
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#FF7A00] to-[#FF5500] px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:brightness-105"
                >
                  <PlusCircle className="h-4 w-4" /> Post Your Ad
                </button>
              </div>
            </div>
          </div>

          {/* Desktop Carousel Arrows */}
          <button
            type="button"
            onClick={() => setSlideIdx((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
            aria-label="Previous slide"
            className="absolute left-3 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-[#07165B] shadow-md transition hover:bg-white md:flex"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length)}
            aria-label="Next slide"
            className="absolute right-3 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-[#07165B] shadow-md transition hover:bg-white md:flex"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* Three-Slide Carousel Indicators */}
        <div className="mt-2.5 flex items-center justify-center gap-1.5 sm:mt-3.5 sm:gap-2" role="tablist" aria-label="Hero banner slides">
          {HERO_SLIDES.map((s, idx) => {
            const active = idx === slideIdx;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Slide ${idx + 1}: ${s.line1} ${s.line2}`}
                onClick={() => setSlideIdx(idx)}
                className={`h-2 rounded-full transition-all ${
                  active ? "w-2.5 bg-[#FF6500] sm:w-6" : "w-2 bg-slate-300 hover:bg-slate-400"
                }`}
              />
            );
          })}
        </div>
      </section>

      {/* Our Services Section (Exact Match to Reference Screenshot) */}
      <section className="mx-auto mt-3 w-full max-w-7xl px-3.5 sm:mt-7 sm:px-6 lg:px-8">
        {/* Heading with Orange Horizontal Decorative Lines on Both Sides */}
        <div className="flex items-center justify-center gap-3 sm:gap-4">
          <span
            aria-hidden="true"
            className="h-[2.5px] flex-1 max-w-[90px] rounded-full bg-gradient-to-r from-transparent via-[#FF6500]/75 to-[#FF6500] sm:max-w-[160px]"
          />
          <h2 className="shrink-0 text-[18px] font-black tracking-tight text-[#07165B] sm:text-2xl">
            Our Services
          </h2>
          <span
            aria-hidden="true"
            className="h-[2.5px] flex-1 max-w-[90px] rounded-full bg-gradient-to-l from-transparent via-[#FF6500]/75 to-[#FF6500] sm:max-w-[160px]"
          />
        </div>

        {/* Six Service Cards: 2-Column Mobile Grid, 3-Column Tablet & Desktop Grid */}
        <div className="mt-3.5 grid grid-cols-2 gap-3 sm:mt-6 sm:gap-5 md:grid-cols-3">
          {DEALBAY_SERVICES.map((svc) => (
            <ServiceCard key={svc.id} service={svc} />
          ))}
        </div>
      </section>

      {/* Popular Classified Categories */}
      <section className="dealbay-container mt-10 sm:mt-12">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-[#07165B] sm:text-xl">Popular Classified Categories</h2>
          <Link href="/classifieds" className="text-xs font-bold text-[#0879E8] hover:underline sm:text-sm">
            All Categories →
          </Link>
        </div>
        <div className="no-scrollbar mt-3.5 flex gap-2.5 overflow-x-auto pb-1 sm:flex-wrap">
          {CLASSIFIED_CATEGORIES.map((cat) => (
            <Link
              key={cat.id}
              href={`/classifieds?category=${cat.slug}`}
              className="shrink-0 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-[#07165B] shadow-sm transition hover:border-[#0879E8] hover:bg-[#E7F6FF] hover:text-[#0879E8] sm:text-sm"
            >
              {cat.name}
            </Link>
          ))}
        </div>
      </section>

      {/* Featured & Latest Classified Ads */}
      <section className="dealbay-container mt-10 sm:mt-12">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-[#07165B] sm:text-2xl">
              {featuredClassifieds.length > 0 ? "Featured & Latest Classified Ads" : "Latest Classified Ads"}
            </h2>
            <p className="text-xs text-slate-600 sm:text-sm">
              Buy &amp; sell new and used products directly near you — zero commission
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/classifieds/post"
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FF7A00] to-[#FF5500] px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:brightness-105 sm:text-sm"
            >
              <PlusCircle className="h-4 w-4" /> Post Free Ad
            </Link>
            <Link href="/classifieds" className="shrink-0 text-xs font-bold text-[#0879E8] hover:underline sm:text-sm">
              View all →
            </Link>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {latestClassifieds.slice(0, 8).map((ad) => (
            <Link key={ad.id} href={`/classifieds/${ad.slug || ad.id}`} className="dealbay-card-hover overflow-hidden">
              <div className="relative aspect-[4/3] bg-[#F7F9FC]">
                <img
                  src={resolveMediaUrl(ad.primary_image, "/images/placeholders/shopping.png")}
                  alt={ad.title}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
                {ad.is_featured && (
                  <span className="absolute left-2 top-2 rounded-full bg-[#FFD900] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#07165B] shadow-sm">
                    Featured
                  </span>
                )}
              </div>
              <div className="p-3 sm:p-4">
                <p className="text-[11px] font-bold text-[#0879E8]">{ad.category_name}</p>
                <h3 className="mt-1 line-clamp-2 text-xs font-bold text-[#07165B] sm:text-sm">{ad.title}</h3>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-1">
                  <span className="text-sm font-black text-[#04783A] sm:text-base">{formatINR(ad.price)}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E7F6FF] px-2 py-0.5 text-[10px] font-bold text-[#0879E8]">
                    {ad.condition.replace("_", " ")}
                  </span>
                </div>
                <p className="mt-1.5 flex items-center gap-1 truncate text-[11px] text-slate-500">
                  <MapPin className="h-3 w-3 shrink-0 text-[#FF6500]" /> {ad.location} • {formatRelativeDate(ad.created_at)}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Promotional Advertisements */}
      {ads.length > 0 && (
        <section className="dealbay-container mt-10 sm:mt-12">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
            {ads.slice(0, 2).map((ad) => (
              <div
                key={ad.id}
                className="flex flex-col justify-between overflow-hidden rounded-[22px] bg-gradient-to-r from-[#07165B] to-[#0879E8] p-5 text-white shadow-card sm:flex-row sm:items-center sm:p-6"
              >
                <div className="sm:pr-4">
                  {ad.badge_text && (
                    <span className="inline-block rounded-full bg-[#FFD900] px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#07165B]">
                      {ad.badge_text}
                    </span>
                  )}
                  <h3 className="mt-2.5 text-lg font-extrabold sm:text-xl">{ad.title}</h3>
                  <p className="mt-1 text-xs text-blue-100 sm:text-sm">{ad.subtitle}</p>
                  <Link
                    href={ad.target_url || "/explore"}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-[#07165B] transition hover:bg-[#FFD900]"
                  >
                    {ad.cta_label} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <img
                  src={resolveMediaUrl(ad.image_url, "/images/modules/shopping.png")}
                  alt={ad.title}
                  className="mt-4 h-32 w-full rounded-2xl object-cover sm:mt-0 sm:w-40 sm:shrink-0"
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Featured B2B Businesses & Latest Jobs */}
      <section className="dealbay-container mt-10 grid grid-cols-1 gap-8 sm:mt-12 lg:grid-cols-2">
        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-[#07165B] sm:text-xl">Featured B2B Suppliers</h2>
            <Link href="/b2b" className="text-xs font-bold text-[#0879E8] hover:underline sm:text-sm">
              Explore B2B →
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {businesses.slice(0, 4).map((biz) => (
              <Link
                key={biz.id}
                href={`/b2b/businesses?slug=${biz.slug}`}
                className="dealbay-card-hover flex items-center gap-4 p-4"
              >
                <img
                  src={resolveMediaUrl(biz.logo_url, "/images/placeholders/b2b.png")}
                  alt={biz.company_name}
                  className="h-14 w-14 shrink-0 rounded-2xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate text-sm font-extrabold text-[#07165B] sm:text-base">{biz.company_name}</h3>
                    {biz.is_verified && <BadgeCheck className="h-4 w-4 shrink-0 text-[#0879E8]" />}
                  </div>
                  <p className="text-xs font-bold text-[#0879E8]">
                    {biz.business_type.toUpperCase()} • {biz.industry}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {biz.city}, {biz.state}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-[#07165B] sm:text-xl">Latest Job Opportunities</h2>
            <Link href="/jobs" className="text-xs font-bold text-[#0879E8] hover:underline sm:text-sm">
              Browse jobs →
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {jobs.slice(0, 4).map((job) => (
              <Link
                key={job.id}
                href={`/jobs/job/${job.id}`}
                className="dealbay-card-hover flex items-center justify-between gap-3 p-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={resolveMediaUrl(job.company_logo, "/images/modules/jobs.png")}
                    alt={job.company_name}
                    className="h-12 w-12 shrink-0 rounded-2xl object-cover"
                  />
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-extrabold text-[#07165B]">{job.title}</h3>
                    <p className="truncate text-xs font-medium text-slate-600">
                      {job.company_name} • {job.city}
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-[#FF6500]">
                      {formatSalaryLPA(job.salary_min_inr, job.salary_max_inr)}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-[#FFF2B8] px-3 py-1 text-[11px] font-bold text-[#07165B]">
                  {job.employment_type.replace("_", " ")}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Matrimony Profiles */}
      <section className="dealbay-container mt-10 sm:mt-12">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-[#07165B] sm:text-2xl">Featured Matrimony Profiles</h2>
            <p className="flex items-center gap-1.5 text-xs text-slate-600">
              <Shield className="h-3.5 w-3.5 text-[#0879E8]" /> Privacy-protected demo profiles • Contact details hidden
            </p>
          </div>
          <Link href="/matrimony" className="shrink-0 text-xs font-bold text-[#0879E8] hover:underline sm:text-sm">
            Explore →
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {matrimony.map((mp) => (
            <Link key={mp.id} href={`/matrimony/profile/${mp.id}`} className="dealbay-card-hover overflow-hidden">
              <div className="aspect-[4/3] bg-slate-100">
                <img
                  src={resolveMediaUrl(mp.primary_photo, "/images/placeholders/matrimony-private.png")}
                  alt={mp.display_name}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="p-3 sm:p-4">
                <div className="flex items-center justify-between gap-1">
                  <h3 className="truncate text-sm font-extrabold text-[#07165B]">{mp.display_name}</h3>
                  <span className="shrink-0 rounded-full bg-[#FFE4F1] px-2 py-0.5 text-[11px] font-bold text-[#C2066A]">
                    {mp.age} yrs
                  </span>
                </div>
                <p className="mt-1 truncate text-xs font-semibold text-[#0879E8]">{mp.occupation}</p>
                <p className="mt-0.5 truncate text-[11px] text-slate-500">
                  {mp.education} • {mp.city}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Popular Local Services & Trending Courses */}
      <section className="dealbay-container mt-10 grid grid-cols-1 gap-8 sm:mt-12 lg:grid-cols-2">
        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-[#07165B] sm:text-xl">Popular Local Services</h2>
            <Link href="/services" className="text-xs font-bold text-[#0879E8] hover:underline sm:text-sm">
              Book services →
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3.5 sm:gap-4">
            {services.slice(0, 4).map((svc) => (
              <Link
                key={svc.id}
                href={`/services?search=${encodeURIComponent(svc.title)}`}
                className="dealbay-card-hover overflow-hidden"
              >
                <img
                  src={resolveMediaUrl(svc.image_url, "/images/modules/services.png")}
                  alt={svc.title}
                  className="aspect-[16/10] w-full object-cover"
                />
                <div className="p-3 sm:p-3.5">
                  <h3 className="line-clamp-1 text-xs font-extrabold text-[#07165B] sm:text-sm">{svc.title}</h3>
                  <p className="mt-1 truncate text-[11px] text-slate-500">
                    {svc.city} • {svc.price_unit}
                  </p>
                  <p className="mt-1.5 text-sm font-extrabold text-[#0879E8]">{formatINR(svc.base_price)}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-[#07165B] sm:text-xl">Trending Courses</h2>
            <Link href="/education" className="text-xs font-bold text-[#0879E8] hover:underline sm:text-sm">
              Explore courses →
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3.5 sm:gap-4">
            {courses.slice(0, 4).map((c) => (
              <Link key={c.id} href={`/education/course/${c.id}`} className="dealbay-card-hover overflow-hidden">
                <img
                  src={resolveMediaUrl(c.thumbnail_url, "/images/modules/education.png")}
                  alt={c.title}
                  className="aspect-[16/10] w-full object-cover"
                />
                <div className="p-3 sm:p-3.5">
                  <h3 className="line-clamp-1 text-xs font-extrabold text-[#07165B] sm:text-sm">{c.title}</h3>
                  <p className="mt-1 truncate text-[11px] text-slate-500">
                    {c.instructor_name} • {c.duration_hours} hrs
                  </p>
                  <p className="mt-1.5 text-sm font-extrabold text-[#0879E8]">{formatINR(c.price)}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Dual Partner CTAs */}
      <section className="dealbay-container mt-12 grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="dealbay-card flex flex-col justify-between bg-[#E7F6FF]/80 p-6 sm:p-7">
          <div>
            <span className="inline-block rounded-full bg-[#FFD900] px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#07165B]">
              Grow With DealBay
            </span>
            <h3 className="mt-2.5 text-xl font-extrabold text-[#07165B] sm:text-2xl">Become a Seller or B2B Supplier</h3>
            <p className="mt-2 text-sm text-slate-600">
              Reach buyers across Hyderabad, Bengaluru, Chennai, Mumbai &amp; pan-India with verified seller storefronts and
              wholesale quotation tools.
            </p>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/classifieds/post" className="dealbay-btn-orange">
              Post Free Ad
            </Link>
            <Link href="/b2b/suppliers" className="dealbay-btn-secondary bg-white">
              Register B2B Business
            </Link>
          </div>
        </div>

        <div className="dealbay-card flex flex-col justify-between bg-white p-6 sm:p-7">
          <div>
            <span className="inline-block rounded-full bg-[#FFF2B8] px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#FF6500]">
              Offer Expertise
            </span>
            <h3 className="mt-2.5 text-xl font-extrabold text-[#07165B] sm:text-2xl">
              Join as a Service Provider or Instructor
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Accept local service bookings in your city or publish certified online courses for Indian learners — using
              your existing DealBay account.
            </p>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/services/providers" className="dealbay-btn-orange">
              Offer Local Services
            </Link>
            <Link href="/education/instructors" className="dealbay-btn-secondary">
              Become an Instructor
            </Link>
          </div>
        </div>
      </section>

      </div>

      <PostAdModal open={postOpen} onClose={() => setPostOpen(false)} />
    </div>
  );
}
