"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Award,
  BadgeCheck,
  ChevronRight,
  Clock,
  Headphones,
  Heart,
  LayoutGrid,
  MapPin,
  Percent,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  Star,
  Tag,
  Truck,
} from "lucide-react";
import { getStaticShoppingHomeData } from "@/data/demo/homepage";
import { api } from "@/lib/api";
import { USE_STATIC_DATA } from "@/lib/config";
import { useAuth } from "@/lib/auth";
import { formatINR, resolveMediaUrl } from "@/lib/utilities";
import { MobileProductGrid } from "@/modules/shopping/components/MobileProductGrid";
import { ModuleHeroBanner } from "@/components/modules/ModuleHeroBanner";
import { ModuleSearchBar } from "@/components/modules/ModuleSearchBar";
import { ModuleQuickActions } from "@/components/modules/ModuleQuickActions";
import { ModuleCategoryGrid } from "@/components/modules/ModuleCategoryGrid";
import { PromotionalBanner } from "@/components/modules/PromotionalBanner";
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

const SHOPPING_PROMO_SLIDES = [
  {
    id: "mega-deals",
    titlePrefix: "Mega Shopping",
    titleHighlight: "Deals",
    subtitle: "5G Smartphones, Laptops, ANC Audio & Footwear at unbeatable prices.",
    ctaLabel: "Up to 50% OFF",
    ctaHref: "/shopping/products?is_deal=1",
    ctaStyle: "yellow" as const,
    image: "/images/shopping/banners/electronics-festival.jpg",
    imageAlt: "Mega Shopping Deals on electronics and gadgets",
    gradientClass: "from-[#1A2980] via-[#4F46E5] to-[#7E22CE]",
  },
  {
    id: "handloom-fest",
    titlePrefix: "Indian Handloom",
    titleHighlight: "Festival",
    subtitle: "Authentic Pochampally Ikat, Gadwal silk & Kalamkari crafts.",
    ctaLabel: "Shop Handloom",
    ctaHref: "/shopping/products?is_handloom=1",
    ctaStyle: "yellow" as const,
    image: "/images/shopping/banners/indian-handloom.jpg",
    imageAlt: "Authentic Indian Handloom Sarees",
    gradientClass: "from-[#07165B] via-[#0879E8] to-[#0557B8]",
  },
  {
    id: "fashion-style",
    titlePrefix: "Fresh Fashion",
    titleHighlight: "New Arrivals",
    subtitle: "Curated ethnic kurtas, menswear & footwear delivered pan-India.",
    ctaLabel: "Explore Fashion",
    ctaHref: "/shopping/products?category=fashion",
    ctaStyle: "yellow" as const,
    image: "/images/shopping/banners/fashion-collection.jpg",
    imageAlt: "Fashion and Lifestyle Collection",
    gradientClass: "from-[#0F2942] via-[#0879E8] to-[#2563EB]",
  },
  {
    id: "home-living",
    titlePrefix: "Smart Home",
    titleHighlight: "Kitchen & Living",
    subtitle: "Mixer grinders, cookware, teak furniture & farm-fresh groceries.",
    ctaLabel: "Shop Home",
    ctaHref: "/shopping/products?category=home-kitchen",
    ctaStyle: "yellow" as const,
    image: "/images/shopping/banners/home-kitchen.jpg",
    imageAlt: "Home and Kitchen Appliances",
    gradientClass: "from-[#07165B] via-[#1D4ED8] to-[#0879E8]",
  },
];

const SHOPPING_CATEGORIES_8 = [
  { label: "Mobiles & Tablets", image: "/images/shopping/categories/mobiles.jpg", href: "/shopping/products?category=mobiles" },
  { label: "Electronics & Appliances", image: "/images/shopping/categories/electronics.jpg", href: "/shopping/products?category=electronics" },
  { label: "Fashion & Accessories", image: "/images/shopping/categories/fashion.jpg", href: "/shopping/products?category=fashion" },
  { label: "Home & Furniture", image: "/images/shopping/categories/furniture.jpg", href: "/shopping/products?category=furniture" },
  { label: "Beauty & Personal Care", image: "/images/shopping/categories/beauty.jpg", href: "/shopping/products?category=beauty" },
  { label: "Health & Fitness", image: "/images/shopping/categories/sports.jpg", href: "/shopping/products?category=sports" },
  { label: "Books & Stationery", image: "/images/shopping/categories/books.jpg", href: "/shopping/products?category=books" },
  { label: "More Categories", icon: <LayoutGrid className="h-6 w-6 text-[#0879E8]" />, href: "/shopping/categories" },
];

export function ShoppingHomepageClient({ initialData }: { initialData: ShoppingHomeData | null }) {
  const router = useRouter();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [wishlistedIds, setWishlistedIds] = useState<Record<number, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(8 * 3600 + 24 * 60 + 36);

  const staticHome = getStaticShoppingHomeData();

  const { data: apiData } = useQuery({
    queryKey: ["shopping-home-data"],
    queryFn: () => api.get<ShoppingHomeData>("/shopping/home/", { skipAuth: true }),
    initialData: initialData ?? staticHome,
    enabled: !USE_STATIC_DATA,
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 8 * 3600 + 24 * 60 + 36));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const pickNonEmpty = <T,>(candidate: T[] | undefined | null, fallback: T[]): T[] =>
    candidate && candidate.length > 0 ? candidate : fallback;

  const data = USE_STATIC_DATA ? staticHome : apiData || initialData || staticHome;
  const deals = pickNonEmpty(data?.deals_of_the_day, staticHome.deals_of_the_day);
  const bestSellers = pickNonEmpty(data?.best_sellers, staticHome.best_sellers);
  const electronics = pickNonEmpty(data?.electronics, staticHome.electronics);
  const fashion = pickNonEmpty(data?.fashion, staticHome.fashion);
  const homeKitchen = pickNonEmpty(data?.home_kitchen, staticHome.home_kitchen);
  const sellers = pickNonEmpty(data?.featured_sellers, staticHome.featured_sellers);
  const recent = pickNonEmpty(data?.recent_products, staticHome.recent_products);
  const recommended = pickNonEmpty(data?.recommended_products, staticHome.recommended_products);

  const hrs = String(Math.floor(secondsLeft / 3600)).padStart(2, "0");
  const mins = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  const handleSearchSubmit = (q: string) => {
    router.push(q ? `/shopping/products?search=${encodeURIComponent(q)}` : "/shopping/products");
  };

  const toggleWishlist = async (e: React.MouseEvent, product: Product) => {
    e.preventDefault();
    e.stopPropagation();
    setWishlistedIds((prev) => ({ ...prev, [product.id]: !prev[product.id] }));
    if (user) {
      try {
        await api.post("/shopping/wishlist/", { product_id: product.id });
        await qc.invalidateQueries({ queryKey: ["wishlist-summary"] });
      } catch {
        // ignore
      }
    }
  };

  const quickActions = [
    {
      label: "All Categories",
      icon: <LayoutGrid className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#E7F6FF] text-[#0879E8]",
      href: "/shopping/categories",
    },
    {
      label: "Deals & Offers",
      icon: <Tag className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#FFE4E6] text-[#E11D48]",
      href: "/shopping/products?is_deal=1",
    },
    {
      label: "Best Sellers",
      icon: <Star className="h-4 w-4 fill-current sm:h-5 sm:w-5" />,
      iconBg: "bg-[#FFF2B8] text-[#EA580C]",
      href: "/shopping/products?sort=popularity",
    },
    {
      label: "Today's Deals",
      icon: <Percent className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#FEE2E2] text-[#DC2626]",
      href: "/shopping/products?is_deal=1",
    },
    {
      label: "Top Brands",
      icon: <Award className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#DFFFE5] text-[#16A34A]",
      href: "/shopping/products",
    },
    {
      label: "Fast Delivery",
      icon: <Truck className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#E7F6FF] text-[#0879E8]",
      href: "/shopping/products",
    },
  ];

  return (
    <div className="bg-[#F7F9FC] pb-8 md:pb-12">
      {/* 1 & 2. Blue Shopping Marketplace Hero Banner */}
      <ModuleHeroBanner
        theme="shopping"
        icon={<ShoppingCart className="h-6 w-6 sm:h-8 sm:w-8" />}
        titlePrefix="Shopping"
        titleHighlight="Marketplace"
        subtitle="Buy & Sell | New & Used | Best Deals"
        image="/images/modules/shopping.png"
        imageAlt="DealBay Shopping Marketplace"
        ctaSlot={
          <>
            <Link
              href="/shopping/products?is_deal=1"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FFD900] px-4 py-2 text-xs font-extrabold text-[#07165B] shadow hover:brightness-105"
            >
              Today&apos;s Deals <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/shopping/seller"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-2 text-xs font-bold text-white backdrop-blur-sm hover:bg-white/25"
            >
              Sell on DealBay
            </Link>
          </>
        }
      />

      {/* 3. Overlapping Search Bar */}
      <ModuleSearchBar
        value={searchTerm}
        onChange={setSearchTerm}
        onSubmit={handleSearchSubmit}
        placeholder="Search for Products, Brands, Categories..."
      />

      {/* 4. Six Quick Actions */}
      <ModuleQuickActions items={quickActions} />

      {/* 5. Promotional Shopping Deals Banner with Carousel Indicators */}
      <PromotionalBanner slides={SHOPPING_PROMO_SLIDES} dotCount={4} />

      {/* 6. Shop by Category (4-Column Mobile Grid) */}
      <ModuleCategoryGrid
        title="Shop by Category"
        viewAllHref="/shopping/categories"
        columns={4}
        items={SHOPPING_CATEGORIES_8}
      />

      {/* 7 & 8. Today's Best Deals + Deal Product Cards */}
      <section className="mx-auto mt-6 w-full max-w-7xl px-2.5 sm:mt-8 sm:px-6 lg:px-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#DC2626] text-white">
              <Percent className="h-3.5 w-3.5 stroke-[2.6]" />
            </span>
            <h2 className="text-[15px] font-black tracking-tight text-[#07165B] sm:text-xl">
              Today&apos;s Best Deals
            </h2>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#DC2626] px-2.5 py-1 text-[10px] font-extrabold text-white shadow-sm sm:px-3 sm:text-xs">
            <Clock className="h-3 w-3 shrink-0" />
            <span>Ends in</span>
            <span className="rounded bg-white/20 px-1 py-0.5 font-mono">{hrs}</span>:
            <span className="rounded bg-white/20 px-1 py-0.5 font-mono">{mins}</span>:
            <span className="rounded bg-white/20 px-1 py-0.5 font-mono">{secs}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-4">
          {deals.slice(0, 4).map((p) => {
            const mrpNum = p.mrp ? Number(p.mrp) : 0;
            const priceNum = Number(p.price);
            const discount =
              p.discount_percent ?? (mrpNum > priceNum ? Math.round(((mrpNum - priceNum) / mrpNum) * 100) : 25);
            const isWished = Boolean(wishlistedIds[p.id]);

            return (
              <Link
                key={p.id}
                href={`/shopping/product/${p.slug || p.id}`}
                className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-100 bg-white p-2 shadow-[0_2px_10px_rgba(7,22,91,0.06)] transition hover:-translate-y-0.5 hover:border-[#0879E8]/40 hover:shadow-card sm:p-3.5"
              >
                <div>
                  <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-[#F7F9FC]">
                    <img
                      src={resolveMediaUrl(p.primary_image, FALLBACK_SHOPPING_IMG)}
                      alt={p.title}
                      onError={(e) => {
                        e.currentTarget.src = FALLBACK_SHOPPING_IMG;
                      }}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    <button
                      type="button"
                      onClick={(e) => toggleWishlist(e, p)}
                      aria-label="Toggle wishlist"
                      className={`absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full shadow-sm transition ${
                        isWished ? "bg-[#E11D48] text-white" : "bg-white/95 text-[#07165B] hover:text-[#E11D48]"
                      }`}
                    >
                      <Heart className={`h-3.5 w-3.5 ${isWished ? "fill-white" : ""}`} />
                    </button>
                  </div>

                  {discount > 0 && (
                    <span className="mt-2 inline-block rounded-full bg-[#16A34A] px-2 py-0.5 text-[9.5px] font-extrabold text-white sm:text-[10.5px]">
                      {discount}% OFF
                    </span>
                  )}

                  <h3 className="mt-1 line-clamp-2 text-[11.5px] font-extrabold leading-snug text-[#07165B] sm:text-sm">
                    {p.title}
                  </h3>
                </div>

                <div className="mt-1.5 flex flex-wrap items-baseline gap-1.5">
                  <span className="text-xs font-black text-[#FF6500] sm:text-base">{formatINR(p.price)}</span>
                  {mrpNum > priceNum && (
                    <span className="text-[10px] text-slate-400 line-through sm:text-xs">{formatINR(p.mrp)}</span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 9. Featured Verified Sellers */}
      <section className="mx-auto mt-8 w-full max-w-7xl px-2.5 sm:mt-10 sm:px-6 lg:px-8">
        <div className="mb-3.5 flex items-end justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-black text-[#07165B] sm:text-2xl">Featured Verified Sellers</h2>
            <p className="text-[11px] text-slate-600 sm:text-sm">Shop directly from trusted Indian retail storefronts</p>
          </div>
          <Link href="/shopping/seller" className="inline-flex items-center gap-0.5 text-xs font-bold text-[#0879E8] hover:underline sm:text-sm">
            Become a Seller <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {sellers.slice(0, 4).map((s) => (
            <div key={s.id} className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
              <div>
                <div className="relative h-28 w-full overflow-hidden bg-slate-100">
                  <img
                    src={resolveMediaUrl(s.logo_url, FALLBACK_SHOPPING_IMG)}
                    alt={s.store_name}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#07165B]/85 via-[#07165B]/25 to-transparent" />
                  <div className="absolute bottom-2.5 left-3 right-3 text-white">
                    <div className="flex items-center gap-1.5">
                      <h3 className="truncate text-sm font-extrabold">{s.store_name}</h3>
                      {s.is_verified && <BadgeCheck className="h-4 w-4 shrink-0 text-[#FFD900]" />}
                    </div>
                    <p className="flex items-center gap-1 text-[11px] text-blue-100">
                      <MapPin className="h-3 w-3 shrink-0" /> {s.city}, {s.state} • {s.product_count} Products
                    </p>
                  </div>
                </div>
                <div className="p-3.5">
                  <p className="line-clamp-2 text-xs text-slate-600">{s.description}</p>
                </div>
              </div>
              <div className="px-3.5 pb-3.5">
                <Link
                  href={`/shopping/products?seller=${s.slug}`}
                  className="inline-flex w-full items-center justify-center gap-1 rounded-full bg-[#E7F6FF] py-2 text-xs font-bold text-[#07165B] transition hover:bg-[#0879E8] hover:text-white"
                >
                  Visit Store <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Trending Products, Best Selling Products & Recommended Products */}
      <ProductSection
        title="Trending Products"
        subtitle="Freshly approved & trending arrivals on DealBay Shopping"
        href="/shopping/products?sort=newest"
        products={recent.slice(0, 8)}
      />

      <ProductSection
        title="Best Selling Products"
        subtitle="Top-rated customer favorites across India"
        href="/shopping/products?sort=popularity"
        products={bestSellers.slice(0, 8)}
      />

      <ProductSection
        title="Recommended Products"
        subtitle="Top-rated electronics, fashion & home picks across India"
        href="/shopping/products?sort=rating"
        products={[...recommended, ...electronics, ...fashion, ...homeKitchen].slice(0, 8)}
      />

      {/* Shopping Trust Benefits */}
      <section className="mx-auto mt-8 w-full max-w-7xl px-2.5 sm:mt-10 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:rounded-3xl sm:p-8">
          <h2 className="text-center text-base font-black text-[#07165B] sm:text-2xl">
            Why Shop on DealBay Shopping?
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
            {[
              { icon: ShieldCheck, title: "Secure Payments", desc: "Razorpay-verified UPI, cards & netbanking." },
              { icon: BadgeCheck, title: "Trusted Sellers", desc: "Verified Indian storefronts & GST checks." },
              { icon: Award, title: "Quality Products", desc: "Moderated listings with verified reviews." },
              { icon: Truck, title: "Pan-India Delivery", desc: "Reliable dispatch across Indian PIN codes." },
              { icon: RotateCcw, title: "Easy Returns", desc: "7-day eligible return & refund tracking." },
              { icon: Headphones, title: "Customer Support", desc: "Dedicated helpdesk & order tracking." },
            ].map((b) => {
              const Icon = b.icon;
              return (
                <div key={b.title} className="rounded-2xl bg-[#F7F9FC] p-3 text-center sm:p-4">
                  <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-[#E7F6FF] text-[#0879E8] sm:h-10 sm:w-10">
                    <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                  <h3 className="mt-2 text-xs font-bold text-[#07165B] sm:text-sm">{b.title}</h3>
                  <p className="mt-1 text-[11px] leading-snug text-slate-600">{b.desc}</p>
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
    <section className="mx-auto mt-8 w-full max-w-7xl px-2.5 sm:mt-10 sm:px-6 lg:px-8">
      <div className="mb-3.5 flex items-end justify-between gap-2 sm:mb-5">
        <div className="min-w-0">
          <h2 className="text-[15px] font-black text-[#07165B] sm:text-2xl">{title}</h2>
          <p className="mt-0.5 text-[11px] text-slate-600 sm:text-sm">{subtitle}</p>
        </div>
        <Link href={href} className="shrink-0 text-xs font-bold text-[#0879E8] hover:underline sm:text-sm">
          View All →
        </Link>
      </div>
      <MobileProductGrid products={products} />
    </section>
  );
}
