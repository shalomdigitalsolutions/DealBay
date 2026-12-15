"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Award,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Headphones,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";
import { getStaticShoppingHomeData } from "@/data/demo/homepage";
import { api } from "@/lib/api";
import { USE_STATIC_DATA } from "@/lib/config";
import { formatINR, resolveMediaUrl } from "@/lib/utilities";
import { MobileCategoryNavigation } from "@/modules/shopping/components/MobileCategoryNavigation";
import { MobileProductGrid } from "@/modules/shopping/components/MobileProductGrid";
import type { Product, ShoppingCategory, ShoppingSeller } from "@/types/dealbay";

interface ShoppingHomeData {
  categories: ShoppingCategory[];
  deals_of_the_day: Product[];
  best_sellers: Product[];
  electronics: Product[];
  fashion: Product[];
  home_kitchen: Product[];
  handloom_local: Product[];
  featured_sellers: ShoppingSeller[];
  recent_products: Product[];
  recommended_products?: Product[];
  coupons: { code: string; description: string }[];
}

const FALLBACK_SHOPPING_IMG = "/images/shopping/promotional/fallback-product.jpg";

const HERO_CAMPAIGNS = [
  {
    badge: "INDIAN HANDLOOM COLLECTION",
    title: "Handcrafted Sarees, Menswear & Ethnic Style",
    desc: "Authentic Indian weaves, rich fabrics and timeless styles from across India.",
    cta: "Shop Handloom Now",
    href: "/shopping/products?is_handloom=1",
    secondaryCta: "Browse Sarees",
    secondaryHref: "/shopping/products?category=sarees",
    image: "/images/shopping/banners/indian-handloom.jpg",
    mobileImage: "/images/shopping/banners/indian-handloom-mobile.jpg",
  },
  {
    badge: "ELECTRONICS FESTIVAL",
    title: "5G Smartphones, Ultrabooks & Studio Audio",
    desc: "Latest AMOLED smartphones, 13th Gen laptops, and ANC headphones from verified Indian retailers.",
    cta: "Explore Electronics",
    href: "/shopping/products?category=electronics",
    secondaryCta: "Browse Mobiles",
    secondaryHref: "/shopping/products?category=mobiles",
    image: "/images/shopping/banners/electronics-festival.jpg",
    mobileImage: "/images/shopping/banners/electronics-festival-mobile.jpg",
  },
  {
    badge: "FASHION & LIFESTYLE",
    title: "Curated Menswear, Kurtas & Footwear",
    desc: "Fresh everyday apparel, festive Indian fashion, and comfortable footwear delivered pan-India.",
    cta: "Shop Fashion",
    href: "/shopping/products?category=fashion",
    secondaryCta: "Men's Wear",
    secondaryHref: "/shopping/products?category=mens-clothing",
    image: "/images/shopping/banners/fashion-collection.jpg",
    mobileImage: "/images/shopping/banners/fashion-collection-mobile.jpg",
  },
  {
    badge: "HOME & KITCHEN",
    title: "Modern Kitchen Appliances & Living Spaces",
    desc: "Upgrade your home with 750W mixer grinders, tri-ply cookware, inverter fridges, and solid teak furniture.",
    cta: "Shop Home & Kitchen",
    href: "/shopping/products?category=home-kitchen",
    secondaryCta: "Explore Furniture",
    secondaryHref: "/shopping/products?category=furniture",
    image: "/images/shopping/banners/home-kitchen.jpg",
    mobileImage: "/images/shopping/banners/home-kitchen-mobile.jpg",
  },
  {
    badge: "GROCERY & ORGANIC PRODUCTS",
    title: "Farm-Fresh Staples, Spices & Natural Foods",
    desc: "Certified organic harvests, Araku forest honey, grains, and daily pantry essentials.",
    cta: "Shop Grocery Now",
    href: "/shopping/products?category=grocery",
    secondaryCta: "Daily Deals",
    secondaryHref: "/shopping/products?is_deal=1",
    image: "/images/shopping/banners/grocery-organic.jpg",
    mobileImage: "/images/shopping/banners/grocery-organic-mobile.jpg",
  },
];

export function ShoppingHomepageClient({ initialData }: { initialData: ShoppingHomeData | null }) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [userInteracted, setUserInteracted] = useState(false);

  const staticHome = getStaticShoppingHomeData();

  const { data: apiData } = useQuery({
    queryKey: ["shopping-home-data"],
    queryFn: () => api.get<ShoppingHomeData>("/shopping/home/", { skipAuth: true }),
    initialData: initialData ?? staticHome,
    enabled: !USE_STATIC_DATA,
  });

  const pickNonEmpty = <T,>(candidate: T[] | undefined | null, fallback: T[]): T[] =>
    candidate && candidate.length > 0 ? candidate : fallback;

  const data = USE_STATIC_DATA ? staticHome : apiData || initialData || staticHome;

  useEffect(() => {
    if (isHovered || userInteracted) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_CAMPAIGNS.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [isHovered, userInteracted]);

  const currentSlide = HERO_CAMPAIGNS[slideIdx];
  const categories = pickNonEmpty(data?.categories, staticHome.categories);
  const deals = pickNonEmpty(data?.deals_of_the_day, staticHome.deals_of_the_day);
  const bestSellers = pickNonEmpty(data?.best_sellers, staticHome.best_sellers);
  const electronics = pickNonEmpty(data?.electronics, staticHome.electronics);
  const fashion = pickNonEmpty(data?.fashion, staticHome.fashion);
  const homeKitchen = pickNonEmpty(data?.home_kitchen, staticHome.home_kitchen);
  const handloom = pickNonEmpty(data?.handloom_local, staticHome.handloom_local);
  const sellers = pickNonEmpty(data?.featured_sellers, staticHome.featured_sellers);
  const recent = pickNonEmpty(data?.recent_products, staticHome.recent_products);
  const recommended = pickNonEmpty(data?.recommended_products, staticHome.recommended_products);
  const coupons = pickNonEmpty(data?.coupons, staticHome.coupons);

  const goPrev = () => {
    setUserInteracted(true);
    setSlideIdx((p) => (p - 1 + HERO_CAMPAIGNS.length) % HERO_CAMPAIGNS.length);
  };
  const goNext = () => {
    setUserInteracted(true);
    setSlideIdx((p) => (p + 1) % HERO_CAMPAIGNS.length);
  };
  const goToSlide = (idx: number) => {
    setUserInteracted(true);
    setSlideIdx(idx);
  };

  return (
    <div className="space-y-6 pb-8 md:space-y-10 md:pb-12">
      {/* MOBILE COMPACT CIRCULAR CATEGORY STRIP (ABOVE HERO) + REDESIGNED HERO CAROUSEL */}
      <div>
        <MobileCategoryNavigation categories={categories} />

        <section
          aria-label="Promotional Offers Carousel"
          className="mx-auto max-w-[1440px] px-3 pt-2.5 sm:px-6 sm:pt-4 lg:px-8"
        >
          <div
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            className="relative overflow-hidden rounded-2xl bg-[#091D36] shadow-lg"
          >
            {/* Mobile Hero Banner (220–280px height, photo right + dark navy text left) */}
            <div className="relative h-[235px] w-full overflow-hidden min-[400px]:h-[255px] sm:hidden">
              <img
                key={`mob-${currentSlide.badge}`}
                src={currentSlide.mobileImage}
                alt={currentSlide.title}
                onError={(e) => {
                  e.currentTarget.src = FALLBACK_SHOPPING_IMG;
                }}
                className="absolute inset-0 h-full w-full object-cover object-right transition-opacity duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#081A33] via-[#0B2242]/80 to-transparent" />

              <div className="relative z-10 flex h-full max-w-[60%] flex-col justify-center pb-5 pl-8 pr-1 pt-2 text-white min-[380px]:max-w-[58%] min-[380px]:pl-9">
                <span className="inline-flex w-fit items-center gap-1 whitespace-nowrap rounded-full bg-[#F59E0B] px-2 py-0.5 text-[8.5px] font-extrabold uppercase tracking-wider text-slate-950 shadow-sm">
                  <Sparkles className="h-2.5 w-2.5 shrink-0" /> {currentSlide.badge}
                </span>
                <h1 className="mt-1.5 text-[15px] font-extrabold leading-snug drop-shadow min-[375px]:text-base">
                  {currentSlide.title}
                </h1>
                <p className="mt-1 line-clamp-2 text-[10.5px] leading-snug text-blue-100 min-[375px]:text-[11px]">
                  {currentSlide.desc}
                </p>
                <div className="mt-2.5 flex items-center gap-2">
                  <Link
                    href={currentSlide.href}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-[#F59E0B] px-3 py-1.5 text-[11px] font-extrabold text-slate-950 shadow transition hover:bg-amber-400"
                  >
                    {currentSlide.cta} <ArrowRight className="h-3 w-3 shrink-0" />
                  </Link>
                </div>
              </div>

              <button
                type="button"
                aria-label="Previous campaign"
                onClick={goPrev}
                className="absolute left-1.5 top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/45 p-1 text-white backdrop-blur-sm hover:bg-black/70"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next campaign"
                onClick={goNext}
                className="absolute right-1.5 top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/45 p-1 text-white backdrop-blur-sm hover:bg-black/70"
              >
                <ChevronRight className="h-4 w-4" />
              </button>

              <div className="absolute bottom-2 left-1/2 z-20 flex -translate-x-1/2 gap-1.5">
                {HERO_CAMPAIGNS.map((c, idx) => (
                  <button
                    key={c.badge}
                    type="button"
                    aria-label={`Go to slide ${idx + 1}`}
                    onClick={() => goToSlide(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === slideIdx ? "w-5 bg-[#F59E0B]" : "w-1.5 bg-white/55"
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Desktop & Tablet Hero Banner (350–420px desktop, text left + real photography right) */}
            <div className="relative hidden h-[300px] w-full overflow-hidden sm:block md:h-[360px] lg:h-[395px] xl:h-[420px]">
              <img
                key={`desk-${currentSlide.badge}`}
                src={currentSlide.image}
                alt={currentSlide.title}
                onError={(e) => {
                  e.currentTarget.src = FALLBACK_SHOPPING_IMG;
                }}
                className="absolute inset-0 h-full w-full object-cover object-right transition-opacity duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#091D36]/95 via-[#0E284D]/55 to-transparent" />

              <div className="relative z-10 flex h-full max-w-[56%] flex-col justify-center px-12 py-6 text-white md:max-w-[52%] md:px-14 lg:max-w-[50%] lg:px-16">
                <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#F59E0B] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-950 shadow-sm">
                  <Sparkles className="h-3.5 w-3.5" /> {currentSlide.badge}
                </span>
                <h1 className="mt-3 text-[clamp(1.45rem,3vw,2.75rem)] font-extrabold leading-[1.12] tracking-tight text-white drop-shadow">
                  {currentSlide.title}
                </h1>
                <p className="mt-2.5 max-w-lg text-xs leading-relaxed text-slate-100 drop-shadow-sm sm:text-sm lg:text-base">
                  {currentSlide.desc}
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <Link
                    href={currentSlide.href}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] px-5 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg transition hover:bg-amber-400 md:text-sm lg:px-6 lg:py-3"
                  >
                    {currentSlide.cta} <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href={currentSlide.secondaryHref}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/35 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20 md:text-sm lg:px-5 lg:py-3"
                  >
                    {currentSlide.secondaryCta}
                  </Link>
                </div>
              </div>

              <button
                type="button"
                aria-label="Previous campaign"
                onClick={goPrev}
                className="absolute left-3 top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/45 p-2 text-white backdrop-blur-sm transition hover:bg-black/70"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Next campaign"
                onClick={goNext}
                className="absolute right-3 top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/45 p-2 text-white backdrop-blur-sm transition hover:bg-black/70"
              >
                <ChevronRight className="h-5 w-5" />
              </button>

              <div className="absolute bottom-3.5 left-1/2 z-20 flex -translate-x-1/2 gap-2">
                {HERO_CAMPAIGNS.map((c, idx) => (
                  <button
                    key={c.badge}
                    type="button"
                    aria-label={`Go to slide ${idx + 1}`}
                    onClick={() => goToSlide(idx)}
                    className={`h-2.5 rounded-full transition-all ${
                      idx === slideIdx ? "w-8 bg-[#F59E0B]" : "w-2.5 bg-white/60 hover:bg-white"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Promotional Offers & Coupon Strip */}
          {coupons.length > 0 && (
            <div className="mt-2.5 overflow-hidden rounded-xl bg-[#0F2942] py-2 text-[11px] text-blue-100 shadow-sm sm:py-2.5 sm:text-xs">
              <div className="no-scrollbar flex items-center justify-start gap-4 overflow-x-auto px-4 sm:flex-wrap sm:justify-center sm:gap-8">
                {coupons.map((cp) => (
                  <span key={cp.code} className="flex shrink-0 items-center gap-2 whitespace-nowrap">
                    <span className="rounded bg-[#F59E0B] px-2 py-0.5 font-mono text-[10px] font-extrabold text-slate-950 sm:text-[11px]">
                      {cp.code}
                    </span>
                    <span>{cp.description}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* DESKTOP & TABLET SHOP BY CATEGORY CIRCULAR GRID (Hidden on Mobile where Top Circular Strip is Active) */}
      <section aria-label="Shop by Category" className="mx-auto hidden max-w-[1440px] px-6 md:block lg:px-8">
        <div className="rounded-3xl border border-slate-200/70 bg-white px-6 py-6 shadow-sm">
          <div className="flex items-end justify-between gap-2">
            <div>
              <h2 className="text-2xl font-extrabold text-[#123B63]">Shop by Category</h2>
              <p className="mt-0.5 text-sm text-slate-600">Explore 14 curated shopping departments across India</p>
            </div>
            <Link href="/shopping/categories" className="shrink-0 text-sm font-bold text-[#1769AA] hover:underline">
              All Categories →
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-5 gap-x-4 gap-y-6 lg:grid-cols-7 xl:grid-cols-8 min-[1440px]:grid-cols-10">
            {categories.slice(0, 14).map((cat) => (
              <Link
                key={cat.id}
                href={`/shopping/products?category=${cat.slug}`}
                className="group flex flex-col items-center text-center"
              >
                <div className="aspect-square h-20 w-20 overflow-hidden rounded-full bg-slate-100 ring-2 ring-slate-100 shadow-sm transition duration-200 group-hover:-translate-y-0.5 group-hover:ring-[#1769AA] lg:h-[88px] lg:w-[88px] xl:h-24 xl:w-24">
                  <img
                    src={resolveMediaUrl(cat.image_url, FALLBACK_SHOPPING_IMG)}
                    alt={cat.name}
                    width={96}
                    height={96}
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_SHOPPING_IMG;
                    }}
                    className="h-full w-full rounded-full object-cover transition duration-300 group-hover:scale-105"
                  />
                </div>
                <h3 className="mt-2.5 line-clamp-2 max-w-[110px] text-xs font-bold leading-snug text-[#202124] group-hover:text-[#1769AA]">
                  {cat.name}
                </h3>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* DEALS OF THE DAY */}
      <section className="mx-auto max-w-[1440px] px-3 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-blue-50/40 p-3 sm:rounded-3xl sm:p-7">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 sm:mb-5">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F59E0B] text-slate-950 sm:h-10 sm:w-10">
                <Clock className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-[#123B63] sm:text-2xl">Deals of the Day</h2>
                <p className="text-[11px] font-medium text-slate-600 sm:text-xs">
                  Handpicked daily INR price drops from verified sellers
                </p>
              </div>
            </div>
            <Link href="/shopping/products?is_deal=1" className="text-xs font-bold text-[#1769AA] hover:underline sm:text-sm">
              View All Deals →
            </Link>
          </div>

          <MobileProductGrid products={deals.slice(0, 10)} />
        </div>
      </section>

      {/* BEST SELLING PRODUCTS */}
      <ProductSection
        title="Best Selling Products"
        subtitle="Top-rated customer favorites across India"
        href="/shopping/products?sort=popularity"
        products={bestSellers.slice(0, 10)}
      />

      {/* ELECTRONICS COLLECTION */}
      <ProductSection
        title="Electronics, Mobiles & Laptops"
        subtitle="Smartphones, ultrabooks, ANC headphones, smartwatches & audio"
        href="/shopping/products?category=electronics"
        products={electronics.slice(0, 5)}
      />

      {/* FASHION COLLECTION */}
      <ProductSection
        title="Fashion, Sarees & Footwear"
        subtitle="Men's shirts, festive kurtas, silk sarees, kurtis & sneakers"
        href="/shopping/products?category=fashion"
        products={fashion.slice(0, 5)}
      />

      {/* HOME & KITCHEN */}
      <ProductSection
        title="Home, Kitchen & Furniture"
        subtitle="Mixer grinders, frost-free refrigerators, cookware & solid wood furniture"
        href="/shopping/products?category=home-kitchen"
        products={homeKitchen.slice(0, 5)}
      />

      {/* INDIAN HANDLOOM & LOCAL PRODUCTS */}
      <section className="mx-auto max-w-[1440px] px-3 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50/70 via-white to-amber-50/50 p-3 sm:rounded-3xl sm:p-7">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 sm:mb-5">
            <div>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-800 sm:px-3 sm:text-[11px]">
                Made in India Artisans &amp; Organics
              </span>
              <h2 className="mt-1.5 text-base font-extrabold text-[#123B63] sm:mt-2 sm:text-2xl">
                Indian Handloom &amp; Local Products
              </h2>
              <p className="text-xs text-slate-600 sm:text-sm">
                Pochampally Ikat, Gadwal sarees, Kalamkari, Pembarthi brassware &amp; regional organic harvests
              </p>
            </div>
            <Link href="/shopping/products?is_handloom=1" className="text-xs font-bold text-[#1769AA] hover:underline sm:text-sm">
              Explore Collection →
            </Link>
          </div>
          <MobileProductGrid products={handloom.slice(0, 6)} />
        </div>
      </section>

      {/* FEATURED SELLERS */}
      <section className="mx-auto max-w-[1440px] px-3 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-[#123B63] sm:text-2xl">Featured Verified Sellers</h2>
            <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">Shop directly from trusted Indian retail storefronts</p>
          </div>
          <Link href="/shopping/seller" className="shrink-0 text-xs font-bold text-[#1769AA] hover:underline sm:text-sm">
            Become a Seller →
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:mt-5 sm:grid-cols-2 lg:grid-cols-4">
          {sellers.map((s) => (
            <div key={s.id} className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div>
                <div className="relative h-32 w-full overflow-hidden bg-slate-100">
                  <img
                    src={resolveMediaUrl(s.logo_url, FALLBACK_SHOPPING_IMG)}
                    alt={s.store_name}
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_SHOPPING_IMG;
                    }}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-900/20 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-white">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="truncate text-sm font-extrabold sm:text-base">{s.store_name}</h3>
                        {s.is_verified && <BadgeCheck className="h-4 w-4 shrink-0 text-amber-300" />}
                      </div>
                      <p className="flex items-center gap-1 text-[11px] text-blue-100">
                        <MapPin className="h-3 w-3 shrink-0" /> {s.city}, {s.state} • {s.product_count} Products
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-3.5 sm:p-4">
                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">{s.description}</p>

                  {s.featured_products?.length > 0 && (
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      {s.featured_products.slice(0, 3).map((fp) => (
                        <Link
                          key={fp.id}
                          href={`/shopping/product/${fp.slug || fp.id}`}
                          className="rounded-xl border border-slate-100 bg-slate-50 p-1.5 text-center hover:border-blue-200"
                        >
                          <img
                            src={resolveMediaUrl(fp.primary_image, FALLBACK_SHOPPING_IMG)}
                            alt={fp.title}
                            width={120}
                            height={120}
                            loading="lazy"
                            decoding="async"
                            onError={(e) => {
                              e.currentTarget.src = FALLBACK_SHOPPING_IMG;
                            }}
                            className="aspect-square w-full rounded-lg bg-white object-cover"
                          />
                          <p className="mt-1 truncate text-[10px] font-bold text-[#123B63]">{formatINR(fp.price)}</p>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="px-3.5 pb-3.5 sm:px-4 sm:pb-4">
                <Link
                  href={`/shopping/products?seller=${s.slug}`}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#EAF3FC] py-2 text-xs font-bold text-[#1769AA] transition hover:bg-[#1769AA] hover:text-white"
                >
                  Visit Store <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* TRENDING PRODUCTS */}
      <ProductSection
        title="Trending Products"
        subtitle="Freshly approved & trending arrivals on DealBay Shopping"
        href="/shopping/products?sort=newest"
        products={recent.slice(0, 10)}
      />

      {/* RECOMMENDED PRODUCTS */}
      <ProductSection
        title="Recommended Products"
        subtitle="Top-rated customer picks recommended across India"
        href="/shopping/products?sort=rating"
        products={recommended.slice(0, 10)}
      />

      {/* SHOPPING BENEFITS */}
      <section className="mx-auto max-w-[1440px] px-3 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:rounded-3xl sm:p-8">
          <h2 className="text-center text-base font-extrabold text-[#123B63] sm:text-2xl">
            Why Shop on DealBay Shopping?
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
            {[
              { icon: ShieldCheck, title: "Secure Payments", desc: "Razorpay-verified UPI, cards & netbanking." },
              { icon: BadgeCheck, title: "Trusted Sellers", desc: "Admin-verified Indian storefronts & GST checks." },
              { icon: Award, title: "Quality Products", desc: "Moderated listings with verified buyer reviews." },
              { icon: Truck, title: "Pan-India Delivery", desc: "Reliable dispatch across Indian PIN codes." },
              { icon: RotateCcw, title: "Easy Returns", desc: "7-day eligible return & refund tracking." },
              { icon: Headphones, title: "Customer Support", desc: "Dedicated helpdesk & order tracking." },
            ].map((b) => {
              const Icon = b.icon;
              return (
                <div key={b.title} className="rounded-2xl bg-[#F5F7FA] p-3 text-center sm:p-4">
                  <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF3FC] text-[#1769AA] sm:h-10 sm:w-10">
                    <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                  <h3 className="mt-2 text-xs font-bold text-[#123B63] sm:mt-2.5 sm:text-sm">{b.title}</h3>
                  <p className="mt-1 text-[11px] leading-snug text-slate-600 sm:text-xs">{b.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}

function ProductSection({
  title,
  subtitle,
  href,
  products,
}: {
  title: string;
  subtitle: string;
  href: string;
  products: Product[];
}) {
  if (!products.length) return null;
  return (
    <section className="mx-auto max-w-[1440px] px-3 sm:px-6 lg:px-8">
      <div className="mb-3.5 flex items-end justify-between gap-2 sm:mb-5">
        <div className="min-w-0">
          <h2 className="text-base font-extrabold text-[#123B63] sm:text-2xl">{title}</h2>
          <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">{subtitle}</p>
        </div>
        <Link href={href} className="shrink-0 text-xs font-bold text-[#1769AA] hover:underline sm:text-sm">
          View All →
        </Link>
      </div>
      <MobileProductGrid products={products} />
    </section>
  );
}
