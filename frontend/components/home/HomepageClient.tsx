"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Building2,
  GraduationCap,
  HeartHandshake,
  MapPin,
  PlusCircle,
  Search,
  Shield,
  ShoppingBag,
  Star,
  Wrench,
} from "lucide-react";
import { getStaticHomepageData } from "@/data/demo/homepage";
import { api } from "@/lib/api";
import { USE_STATIC_DATA } from "@/lib/config";
import { useAuth } from "@/lib/auth";
import { formatINR, formatSalaryLPA, resolveMediaUrl } from "@/lib/utilities";
import { PostAdModal } from "@/components/modals/PostAdModal";
import type {
  Advertisement,
  BusinessProfile,
  Course,
  Job,
  MatrimonyProfile,
  Product,
  ServiceItem,
} from "@/types/dealbay";

interface HomepageData {
  popular_categories: { id: number; name: string; slug: string; icon: string }[];
  trending_products: Product[];
  featured_businesses: BusinessProfile[];
  latest_jobs: Job[];
  featured_matrimony: MatrimonyProfile[];
  popular_services: ServiceItem[];
  trending_courses: Course[];
  advertisements: Advertisement[];
}

const MODULE_CARDS = [
  {
    title: "Shopping Marketplace",
    desc: "Electronics, handloom fashion, home essentials & verified Indian retail sellers.",
    href: "/shopping",
    image: "/images/modules/shopping.png",
    icon: ShoppingBag,
    badge: "Retail & Deals",
    accent: "bg-blue-50 text-[#1769AA]",
  },
  {
    title: "B2B Marketplace",
    desc: "Connect directly with manufacturers, wholesalers, MOQ pricing & RFQs.",
    href: "/b2b",
    image: "/images/modules/b2b.png",
    icon: Building2,
    badge: "Wholesale",
    accent: "bg-indigo-50 text-indigo-700",
  },
  {
    title: "Jobs & Recruitment",
    desc: "Explore verified Indian tech, finance, design & operations careers.",
    href: "/jobs",
    image: "/images/modules/jobs.png",
    icon: Briefcase,
    badge: "Careers",
    accent: "bg-sky-50 text-sky-700",
  },
  {
    title: "Matrimony & Matchmaking",
    desc: "Privacy-first matchmaking with photo controls and verified demo profiles.",
    href: "/matrimony",
    image: "/images/modules/matrimony.png",
    icon: HeartHandshake,
    badge: "Privacy Protected",
    accent: "bg-rose-50 text-rose-700",
  },
  {
    title: "Local Services",
    desc: "Book trusted electricians, plumbers, AC technicians & home experts nearby.",
    href: "/services",
    image: "/images/modules/services.png",
    icon: Wrench,
    badge: "Instant Booking",
    accent: "bg-amber-50 text-amber-700",
  },
  {
    title: "Digital Skills & Training",
    desc: "Upskill with practical Indian courses, quizzes & completion certificates.",
    href: "/education",
    image: "/images/modules/education.png",
    icon: GraduationCap,
    badge: "Courses",
    accent: "bg-emerald-50 text-emerald-700",
  },
];

export function HomepageClient({ initialData }: { initialData: HomepageData | null }) {
  const router = useRouter();
  const { user } = useAuth();
  const [heroQuery, setHeroQuery] = useState("");
  const [heroCity, setHeroCity] = useState("");
  const [postOpen, setPostOpen] = useState(false);

  const staticHome = getStaticHomepageData();

  const { data: apiData } = useQuery({
    queryKey: ["homepage-aggregate"],
    queryFn: () => api.get<HomepageData>("/homepage/", { skipAuth: true }),
    initialData: initialData ?? staticHome,
    enabled: !USE_STATIC_DATA,
  });

  const data = USE_STATIC_DATA ? staticHome : apiData || initialData || staticHome;
  const pickNonEmpty = <T,>(arr: T[] | undefined | null, fallback: T[]): T[] =>
    arr && arr.length > 0 ? arr : fallback;

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (heroQuery.trim()) params.set("q", heroQuery.trim());
    if (heroCity.trim()) params.set("city", heroCity.trim());
    router.push(`/search?${params.toString()}`);
  };

  const handlePostAd = () => {
    if (!user) {
      router.push("/login?next=/dashboard/listings");
      return;
    }
    setPostOpen(true);
  };

  const categories = pickNonEmpty(data?.popular_categories, staticHome.popular_categories);
  const products = pickNonEmpty(data?.trending_products, staticHome.trending_products);
  const businesses = pickNonEmpty(data?.featured_businesses, staticHome.featured_businesses);
  const jobs = pickNonEmpty(data?.latest_jobs, staticHome.latest_jobs);
  const matrimony = pickNonEmpty(data?.featured_matrimony, staticHome.featured_matrimony);
  const services = pickNonEmpty(data?.popular_services, staticHome.popular_services);
  const courses = pickNonEmpty(data?.trending_courses, staticHome.trending_courses);
  const ads = pickNonEmpty(data?.advertisements, staticHome.advertisements);

  return (
    <div className="pb-12">
      {/* Hero Banner */}
      <section className="relative overflow-hidden border-b border-blue-100 bg-gradient-to-br from-[#EAF3FC] via-white to-[#F7F9FC]">
        <div className="dealbay-container grid grid-cols-1 items-center gap-8 py-10 lg:grid-cols-12 lg:py-14">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-white px-3.5 py-1 text-xs font-semibold text-[#1769AA] shadow-sm">
              <BadgeCheck className="h-4 w-4" /> India&apos;s Unified 6-in-1 Digital Marketplace
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#123B63] sm:text-5xl sm:leading-tight">
              Everything You Need, <span className="text-[#1769AA]">All in One Place.</span>
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Shop smarter, grow your business, find opportunities, discover services and learn new skills with DealBay —
              powered by one secure common account.
            </p>

            {/* Hero Search */}
            <form
              onSubmit={handleHeroSearch}
              className="mt-6 flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-card sm:flex-row"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={heroQuery}
                  onChange={(e) => setHeroQuery(e.target.value)}
                  placeholder="Search smartphones, textiles, Python jobs, electricians..."
                  className="w-full rounded-xl bg-transparent py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              <div className="relative sm:w-44">
                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={heroCity}
                  onChange={(e) => setHeroCity(e.target.value)}
                  placeholder="City (e.g. Hyderabad)"
                  className="w-full rounded-xl border border-slate-100 bg-[#F7F9FC] py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              <button type="submit" className="dealbay-btn-primary shrink-0 px-6">
                Search DealBay
              </button>
            </form>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link href="/explore" className="dealbay-btn-primary">
                Browse Marketplace <ArrowRight className="h-4 w-4" />
              </Link>
              <button onClick={handlePostAd} className="dealbay-btn-secondary">
                <PlusCircle className="h-4 w-4" /> Post Your Ad
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-3xl border border-blue-100 bg-white p-2 shadow-xl">
              <img
                src="/images/banners/hero-marketplace.png"
                alt="DealBay multi-service Indian digital marketplace"
                className="aspect-[16/10] w-full rounded-2xl object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Six Service Cards */}
      <section className="dealbay-container mt-12">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold text-[#123B63]">Six Services, One DealBay Account</h2>
            <p className="mt-1 text-sm text-slate-600">
              Browse freely as a guest or sign in once to unlock every marketplace module.
            </p>
          </div>
          <Link href="/explore" className="inline-flex items-center gap-1 text-sm font-semibold text-[#1769AA] hover:underline">
            Explore all modules <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {MODULE_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <Link key={card.href} href={card.href} className="dealbay-card-hover group flex flex-col overflow-hidden">
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                  <img
                    src={card.image}
                    alt={card.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <span
                    className={`absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold shadow-sm ${card.accent}`}
                  >
                    <Icon className="h-3.5 w-3.5" /> {card.badge}
                  </span>
                </div>
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <h3 className="text-lg font-bold text-[#123B63] group-hover:text-[#1769AA]">{card.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{card.desc}</p>
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1769AA]">
                    Explore <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Popular Categories */}
      {categories.length > 0 && (
        <section className="dealbay-container mt-12">
          <h2 className="text-xl font-bold text-[#123B63]">Popular Shopping Categories</h2>
          <div className="mt-4 flex flex-wrap gap-3">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/shopping?category=${cat.slug}`}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-[#1769AA] hover:bg-[#EAF3FC] hover:text-[#1769AA]"
              >
                {cat.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Trending Products */}
      <section className="dealbay-container mt-12">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-[#123B63]">Trending Products</h2>
            <p className="text-sm text-slate-600">Approved listings from verified Indian sellers</p>
          </div>
          <Link href="/shopping" className="text-sm font-semibold text-[#1769AA] hover:underline">
            View all products →
          </Link>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((p) => (
            <Link key={p.id} href={`/shopping/product/${p.id}`} className="dealbay-card-hover overflow-hidden">
              <div className="aspect-[4/3] bg-slate-50">
                <img
                  src={resolveMediaUrl(p.primary_image, "/images/placeholders/shopping.png")}
                  alt={p.title}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="p-4">
                <p className="text-xs font-semibold text-[#1769AA]">{p.category_name}</p>
                <h3 className="mt-1 line-clamp-2 text-sm font-bold text-slate-900">{p.title}</h3>
                <div className="mt-2 flex items-center justify-between">
                  <div>
                    <span className="text-base font-extrabold text-[#123B63]">{formatINR(p.price)}</span>
                    {p.mrp && Number(p.mrp) > Number(p.price) && (
                      <span className="ml-2 text-xs text-slate-400 line-through">{formatINR(p.mrp)}</span>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                    <Star className="h-3 w-3 fill-amber-500 text-amber-500" /> {p.rating_avg}
                  </span>
                </div>
                <p className="mt-2 truncate text-xs text-slate-500">
                  {p.seller_name} • {p.city}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Promotional Advertisements */}
      {ads.length > 0 && (
        <section className="dealbay-container mt-12">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {ads.slice(0, 2).map((ad) => (
              <div
                key={ad.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-blue-200 bg-gradient-to-r from-[#123B63] to-[#1769AA] p-6 text-white shadow-card sm:flex-row sm:items-center"
              >
                <div className="sm:pr-4">
                  {ad.badge_text && (
                    <span className="inline-block rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider">
                      {ad.badge_text}
                    </span>
                  )}
                  <h3 className="mt-2 text-xl font-bold">{ad.title}</h3>
                  <p className="mt-1.5 text-sm text-blue-100">{ad.subtitle}</p>
                  <Link
                    href={ad.target_url || "/explore"}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#123B63] hover:bg-blue-50"
                  >
                    {ad.cta_label} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <img
                  src={resolveMediaUrl(ad.image_url)}
                  alt={ad.title}
                  className="mt-4 h-32 w-full rounded-xl object-cover sm:mt-0 sm:w-40 sm:shrink-0"
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Featured B2B Businesses & Latest Jobs */}
      <section className="dealbay-container mt-12 grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#123B63]">Featured B2B Suppliers</h2>
            <Link href="/b2b" className="text-sm font-semibold text-[#1769AA] hover:underline">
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
                  className="h-14 w-14 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate font-bold text-slate-900">{biz.company_name}</h3>
                    {biz.is_verified && <BadgeCheck className="h-4 w-4 shrink-0 text-[#1769AA]" />}
                  </div>
                  <p className="text-xs font-medium text-[#1769AA]">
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
            <h2 className="text-xl font-bold text-[#123B63]">Latest Job Opportunities</h2>
            <Link href="/jobs" className="text-sm font-semibold text-[#1769AA] hover:underline">
              Browse jobs →
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {jobs.slice(0, 4).map((job) => (
              <Link
                key={job.id}
                href={`/jobs/job/${job.id}`}
                className="dealbay-card-hover flex items-center justify-between gap-4 p-4"
              >
                <div className="min-w-0">
                  <h3 className="truncate font-bold text-slate-900">{job.title}</h3>
                  <p className="text-xs font-medium text-slate-600">
                    {job.company_name} • {job.city}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[#1769AA]">
                    {formatSalaryLPA(job.salary_min_inr, job.salary_max_inr)}
                  </p>
                </div>
                <span className="shrink-0 rounded-xl bg-[#EAF3FC] px-3 py-1.5 text-xs font-semibold text-[#1769AA]">
                  {job.employment_type.replace("_", " ")}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Matrimony (Privacy Safe) & Local Services */}
      <section className="dealbay-container mt-12">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-[#123B63]">Featured Matrimony Profiles</h2>
            <p className="flex items-center gap-1.5 text-xs text-slate-600">
              <Shield className="h-3.5 w-3.5 text-[#1769AA]" /> Fictional demonstration profiles • Contact details hidden from public visitors
            </p>
          </div>
          <Link href="/matrimony" className="text-sm font-semibold text-[#1769AA] hover:underline">
            Explore Matrimony →
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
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
              <div className="p-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900">{mp.display_name}</h3>
                  <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                    {mp.age} yrs
                  </span>
                </div>
                <p className="mt-1 truncate text-xs font-medium text-[#1769AA]">{mp.occupation}</p>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {mp.education} • {mp.city}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Popular Local Services & Trending Courses */}
      <section className="dealbay-container mt-12 grid grid-cols-1 gap-10 lg:grid-cols-2">
        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#123B63]">Popular Local Services</h2>
            <Link href="/services" className="text-sm font-semibold text-[#1769AA] hover:underline">
              Book services →
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {services.slice(0, 4).map((svc) => (
              <Link key={svc.id} href={`/services?search=${encodeURIComponent(svc.title)}`} className="dealbay-card-hover overflow-hidden">
                <img
                  src={resolveMediaUrl(svc.image_url, "/images/modules/services.png")}
                  alt={svc.title}
                  className="aspect-[16/10] w-full object-cover"
                />
                <div className="p-3.5">
                  <h3 className="line-clamp-1 text-sm font-bold text-slate-900">{svc.title}</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {svc.city} • {svc.price_unit}
                  </p>
                  <p className="mt-1.5 text-sm font-extrabold text-[#1769AA]">{formatINR(svc.base_price)}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#123B63]">Trending Courses</h2>
            <Link href="/education" className="text-sm font-semibold text-[#1769AA] hover:underline">
              Explore courses →
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {courses.slice(0, 4).map((c) => (
              <Link key={c.id} href={`/education/course/${c.id}`} className="dealbay-card-hover overflow-hidden">
                <img
                  src={resolveMediaUrl(c.thumbnail_url, "/images/modules/education.png")}
                  alt={c.title}
                  className="aspect-[16/10] w-full object-cover"
                />
                <div className="p-3.5">
                  <h3 className="line-clamp-1 text-sm font-bold text-slate-900">{c.title}</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {c.instructor_name} • {c.duration_hours} hrs
                  </p>
                  <p className="mt-1.5 text-sm font-extrabold text-[#1769AA]">{formatINR(c.price)}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Dual Partner CTAs */}
      <section className="dealbay-container mt-14 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="dealbay-card flex flex-col justify-between bg-[#EAF3FC]/70 p-7">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#1769AA]">Grow With DealBay</span>
            <h3 className="mt-1 text-2xl font-bold text-[#123B63]">Become a Seller or B2B Supplier</h3>
            <p className="mt-2 text-sm text-slate-600">
              Reach buyers across Hyderabad, Bengaluru, Chennai, Mumbai & pan-India with verified seller storefronts and
              wholesale quotation tools.
            </p>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/shopping/seller" className="dealbay-btn-primary">
              Register as Seller
            </Link>
            <Link href="/b2b/suppliers" className="dealbay-btn-secondary">
              Register B2B Business
            </Link>
          </div>
        </div>

        <div className="dealbay-card flex flex-col justify-between bg-white p-7">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#1769AA]">Offer Expertise</span>
            <h3 className="mt-1 text-2xl font-bold text-[#123B63]">Join as a Service Provider or Instructor</h3>
            <p className="mt-2 text-sm text-slate-600">
              Accept local service bookings in your city or publish certified online courses for Indian learners — using
              your existing DealBay account.
            </p>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/services/providers" className="dealbay-btn-primary">
              Offer Local Services
            </Link>
            <Link href="/education/instructors" className="dealbay-btn-secondary">
              Become an Instructor
            </Link>
          </div>
        </div>
      </section>

      <PostAdModal open={postOpen} onClose={() => setPostOpen(false)} />
    </div>
  );
}
