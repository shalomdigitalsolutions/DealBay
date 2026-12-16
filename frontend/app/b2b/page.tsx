"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  BadgeCheck,
  Building2,
  FileText,
  Handshake,
  LayoutGrid,
  PackageCheck,
  Send,
  ShieldCheck,
  Store,
  Tag,
  UserPlus,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatINR, INDIAN_CITIES, resolveMediaUrl } from "@/lib/utilities";
import { ModuleHeroBanner } from "@/components/modules/ModuleHeroBanner";
import { ModuleSearchBar } from "@/components/modules/ModuleSearchBar";
import { ModuleQuickActions } from "@/components/modules/ModuleQuickActions";
import { PromotionalBanner } from "@/components/modules/PromotionalBanner";
import { ModuleCategoryGrid } from "@/components/modules/ModuleCategoryGrid";
import { SupplierCard } from "@/components/modules/SupplierCard";
import type { B2BListing, BusinessProfile } from "@/types/dealbay";

const B2B_PROMO_SLIDES = [
  {
    id: "b2b-grow",
    titlePrefix: "Grow Your",
    titleHighlight: "Business with DealBay B2B",
    ctaLabel: "Find Suppliers | Get Bulk Deals",
    ctaHref: "/b2b/businesses",
    ctaStyle: "yellow" as const,
    image: "/images/banners/b2b-handshake-promo.jpg",
    imageAlt: "B2B business owners shaking hands",
    gradientClass: "from-[#0652B5] via-[#0879E8] to-[#07165B]",
    highlights: ["Wholesale Prices", "Trusted Suppliers", "Bulk Discounts", "Pan India Supply"],
  },
  {
    id: "b2b-rfq",
    titlePrefix: "Request Bulk",
    titleHighlight: "GST Quotations",
    ctaLabel: "Explore Wholesale Catalog",
    ctaHref: "/b2b/products",
    ctaStyle: "yellow" as const,
    image: "/images/banners/b2b-warehouse-hero.jpg",
    imageAlt: "B2B Wholesale warehouse logistics",
    gradientClass: "from-[#07165B] via-[#0756C9] to-[#0879E8]",
    highlights: ["Direct Factory Rates", "Verified GST Sellers", "Custom Packaging", "Fast Dispatch"],
  },
];

export default function B2BPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [category, setCategory] = useState("");
  const [selectedListing, setSelectedListing] = useState<B2BListing | null>(null);
  const [rfqQty, setRfqQty] = useState(50);
  const [rfqCity, setRfqCity] = useState("Hyderabad");
  const [rfqNotes, setRfqNotes] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const { data: categories } = useQuery({
    queryKey: ["b2b-categories"],
    queryFn: () => api.get<{ id: number; name: string; slug: string }[]>("/b2b/categories/", { skipAuth: true }),
  });

  const qs = new URLSearchParams();
  if (search) qs.set("search", search);
  if (city) qs.set("city", city);
  if (category) qs.set("category", category);

  const { data: listingsRes } = useQuery({
    queryKey: ["b2b-listings", search, city, category],
    queryFn: () => api.get<{ results: B2BListing[] }>(`/b2b/listings/?${qs.toString()}`, { skipAuth: true }),
  });

  const { data: businessesRes } = useQuery({
    queryKey: ["b2b-businesses", city],
    queryFn: () =>
      api.get<{ results: BusinessProfile[] }>(`/b2b/businesses/?city=${encodeURIComponent(city)}`, { skipAuth: true }),
  });

  const handleRfqSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return router.push("/login?next=/b2b");
    if (!selectedListing) return;
    setErr("");
    setMsg("");
    try {
      await api.post("/b2b/quotations/requests/", {
        listing: selectedListing.id,
        quantity: rfqQty,
        delivery_city: rfqCity,
        requirements: rfqNotes,
      });
      setMsg(`Quotation request sent to ${selectedListing.company_name}! Track quotes in Dashboard → My Enquiries.`);
      setSelectedListing(null);
      setRfqNotes("");
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Failed to send quotation request.");
    }
  };

  const quickActions = [
    {
      label: "All Categories",
      icon: <LayoutGrid className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#E7F6FF] text-[#0879E8]",
      href: "#b2b-categories",
    },
    {
      label: "Verified Suppliers",
      icon: <ShieldCheck className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#DFFFE5] text-[#16A34A]",
      href: "/b2b/businesses",
    },
    {
      label: "Bulk Orders",
      icon: <PackageCheck className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#FFF2B8] text-[#EA580C]",
      href: "#b2b-products",
    },
    {
      label: "Best Prices",
      icon: <Tag className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#FEE2E2] text-[#DC2626]",
      href: "/b2b/products",
    },
    {
      label: "RFQ (Get Quote)",
      icon: <FileText className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#E7F6FF] text-[#07165B]",
      href: "/b2b/quotations",
    },
    {
      label: "Become a Supplier",
      icon: <UserPlus className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#F0E3FF] text-[#7E22CE]",
      href: "/b2b/suppliers",
    },
  ];

  const b2bCategoryTiles = [
    { label: "Raw Materials", image: "/images/modules/b2b.png", onClick: () => setCategory("b2b-construction") },
    { label: "Packaging & Printing", image: "/images/b2b/packaging.png", onClick: () => setCategory("b2b-packaging") },
    { label: "Industrial Supplies", image: "/images/demo/b2b-electronics.jpg", onClick: () => setCategory("b2b-machinery") },
    { label: "Office & IT Supplies", image: "/images/shopping/categories/laptops.jpg", onClick: () => setCategory("b2b-electronics") },
    { label: "Food & Beverages", image: "/images/demo/b2b-agro.jpg", onClick: () => setCategory("b2b-food") },
    { label: "Textile & Apparel (Bulk)", image: "/images/b2b/textiles.png", onClick: () => setCategory("b2b-textiles") },
    { label: "Health & Wellness Products", image: "/images/shopping/products/kayaveda-bhringraj-kit.jpg", onClick: () => setCategory("b2b-agriculture") },
    { label: "More Categories", icon: <LayoutGrid className="h-6 w-6 text-[#0879E8]" />, href: "/b2b/products" },
  ];

  const suppliers = businessesRes?.results || [];
  const listings = listingsRes?.results || [];

  return (
    <div className="bg-[#F7F9FC] pb-10">
      {/* 1 & 2. Blue B2B Marketplace Banner */}
      <ModuleHeroBanner
        theme="b2b"
        icon={<Handshake className="h-6 w-6 sm:h-8 sm:w-8" />}
        titleHighlight="B2B Marketplace"
        subtitle="Wholesale | Bulk Orders | Business Deals"
        image="/images/banners/b2b-warehouse-hero.jpg"
        imageAlt="DealBay B2B Wholesale Warehouse & Logistics"
        ctaSlot={
          <>
            <Link href="/b2b/suppliers" className="dealbay-btn-orange px-4 py-2 text-xs">
              Register Business
            </Link>
            <Link href="/b2b/quotations" className="rounded-full bg-white px-4 py-2 text-xs font-extrabold text-[#07165B] hover:bg-[#FFD900]">
              My Quotations
            </Link>
          </>
        }
      />

      {/* 3. Overlapping Search Bar */}
      <ModuleSearchBar
        value={search}
        onChange={setSearch}
        onSubmit={(val) => setSearch(val)}
        placeholder="Search for Products, Suppliers, Manufacturers..."
      />

      {/* 4. Six Quick Actions */}
      <ModuleQuickActions items={quickActions} />

      {/* 5. Promotional B2B Banner */}
      <PromotionalBanner slides={B2B_PROMO_SLIDES} dotCount={4} />

      {/* 6. Shop by Business Category (4-Column Mobile Grid) */}
      <div id="b2b-categories">
        <ModuleCategoryGrid
          title="Shop by Business Category"
          titleIcon={
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0879E8] text-white">
              <Tag className="h-3.5 w-3.5" />
            </span>
          }
          viewAllHref="/b2b/products"
          columns={4}
          items={b2bCategoryTiles}
        />
      </div>

      {/* 7 & 8. Featured Suppliers */}
      <section className="mx-auto mt-6 w-full max-w-7xl px-2.5 sm:mt-8 sm:px-6 lg:px-8">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-[15px] font-black text-[#07165B] sm:text-xl">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#0879E8] text-white">
              <Store className="h-3.5 w-3.5" />
            </span>
            Featured Suppliers
          </h2>
          <Link href="/b2b/businesses" className="text-xs font-extrabold text-[#07165B] hover:text-[#0879E8] sm:text-sm">
            View All &gt;
          </Link>
        </div>

        <div className="grid grid-cols-4 gap-2 sm:gap-4">
          {suppliers.slice(0, 4).map((sup) => (
            <SupplierCard key={sup.id} supplier={sup} variant="compact" />
          ))}
        </div>
      </section>

      {/* Filter Strip for Live Wholesale Listings */}
      <section className="mx-auto mt-7 w-full max-w-7xl px-2.5 sm:px-6 lg:px-8">
        <div className="dealbay-card grid grid-cols-1 gap-3 p-3.5 sm:grid-cols-3 sm:p-4">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter wholesale products..."
            className="dealbay-input"
          />
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="dealbay-input">
            <option value="">All Industries</option>
            {categories?.map((c) => (
              <option key={c.id} value={c.slug}>{c.name}</option>
            ))}
          </select>
          <select value={city} onChange={(e) => setCity(e.target.value)} className="dealbay-input">
            <option value="">All Cities</option>
            {INDIAN_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        {msg && <div className="mt-4 rounded-2xl bg-emerald-50 p-3.5 text-sm font-medium text-emerald-700">{msg}</div>}
        {err && <div className="mt-4 rounded-2xl bg-red-50 p-3.5 text-sm font-medium text-red-700">{err}</div>}
      </section>

      {/* 9. Featured Products / Wholesale Deals */}
      <section id="b2b-products" className="mx-auto mt-7 w-full max-w-7xl px-2.5 sm:px-6 lg:px-8">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-black text-[#07165B] sm:text-xl">Featured Wholesale Products &amp; Bulk Deals</h2>
            <p className="text-xs text-slate-600">Compare MOQ pricing and request direct GST supplier quotations</p>
          </div>
          <Link href="/b2b/quotations" className="text-xs font-bold text-[#0879E8] hover:underline sm:text-sm">
            Recent RFQs →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {listings.map((item) => (
            <div key={item.id} className="dealbay-card-hover flex flex-col justify-between overflow-hidden">
              <div>
                <img
                  src={resolveMediaUrl(item.primary_image, "/images/placeholders/b2b.png")}
                  alt={item.title}
                  className="aspect-[16/10] w-full object-cover"
                />
                <div className="p-4 sm:p-5">
                  <span className="inline-block rounded-full bg-[#DFFFE5] px-2.5 py-0.5 text-[11px] font-bold text-[#04783A]">
                    {item.category_name}
                  </span>
                  <h3 className="mt-2 text-sm font-extrabold text-[#07165B] sm:text-base">{item.title}</h3>
                  <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-slate-600">
                    {item.company_name}{" "}
                    {item.business_verified && <BadgeCheck className="h-3.5 w-3.5 text-[#16A34A]" />} • {item.city}
                  </p>
                  <p className="mt-2 text-base font-black text-[#07165B] sm:text-lg">
                    {formatINR(item.price_min)} – {formatINR(item.price_max)}
                    <span className="ml-1 text-xs font-medium text-slate-500">/ {item.unit_label}</span>
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    MOQ: <strong>{item.min_order_quantity} {item.unit_label}</strong> • Lead time: {item.lead_time_days} days
                  </p>
                </div>
              </div>
              <div className="border-t border-slate-100 p-4">
                <button
                  type="button"
                  onClick={() => {
                    if (!user) return router.push("/login?next=/b2b");
                    setSelectedListing(item);
                    setRfqQty(item.min_order_quantity);
                  }}
                  className="dealbay-btn-primary w-full"
                >
                  <FileText className="h-4 w-4" /> Request Quotation
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Popular Suppliers Directory */}
      <section className="mx-auto mt-10 w-full max-w-7xl px-2.5 sm:px-6 lg:px-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-black text-[#07165B] sm:text-xl">
            <Building2 className="h-5 w-5 text-[#0879E8]" /> Popular Verified Suppliers
          </h2>
          <Link href="/b2b/businesses" className="text-xs font-bold text-[#0879E8] hover:underline sm:text-sm">
            All Suppliers →
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {suppliers.map((biz) => (
            <SupplierCard key={biz.id} supplier={biz} variant="detailed" />
          ))}
        </div>
      </section>

      {/* RFQ Modal */}
      {selectedListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#07165B]/50 p-4 backdrop-blur-sm">
          <form onSubmit={handleRfqSubmit} className="dealbay-card w-full max-w-md space-y-4 p-6">
            <h3 className="text-lg font-extrabold text-[#07165B]">Request Quotation</h3>
            <p className="text-xs text-slate-600">
              Supplier: <strong>{selectedListing.company_name}</strong> — {selectedListing.title}
            </p>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#07165B]">Quantity ({selectedListing.unit_label})</label>
              <input type="number" min={1} required value={rfqQty} onChange={(e) => setRfqQty(Number(e.target.value))} className="dealbay-input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#07165B]">Delivery City</label>
              <input required value={rfqCity} onChange={(e) => setRfqCity(e.target.value)} className="dealbay-input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#07165B]">Specifications / Notes</label>
              <textarea required rows={3} value={rfqNotes} onChange={(e) => setRfqNotes(e.target.value)} placeholder="Packaging, GST billing, delivery timeline..." className="dealbay-input" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSelectedListing(null)} className="dealbay-btn-secondary">Cancel</button>
              <button type="submit" className="dealbay-btn-primary"><Send className="h-4 w-4" /> Send RFQ</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
