"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Building2, FileText, Send } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatINR, INDIAN_CITIES, resolveMediaUrl } from "@/lib/utilities";
import type { B2BListing, BusinessProfile } from "@/types/dealbay";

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
    queryFn: () => api.get<{ results: BusinessProfile[] }>(`/b2b/businesses/?city=${encodeURIComponent(city)}`, { skipAuth: true }),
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

  return (
    <div className="dealbay-container py-8">
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-[#EAF3FC] p-6 sm:flex-row sm:items-center">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#1769AA]">DealBay B2B</span>
          <h1 className="mt-1 text-2xl font-extrabold text-[#123B63]">Manufacturers, Wholesalers &amp; Bulk Suppliers</h1>
          <p className="mt-1 text-sm text-slate-600">Compare MOQ pricing, send enquiries, and receive GST supplier quotations.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/b2b/suppliers" className="dealbay-btn-primary">
            Register Business
          </Link>
          <Link href="/b2b/quotations" className="dealbay-btn-secondary bg-white">
            My Quotations
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="dealbay-card mt-6 grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search wholesale products or suppliers..."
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

      {msg && <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}
      {err && <div className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</div>}

      {/* Wholesale Listings */}
      <h2 className="mt-8 text-xl font-bold text-[#123B63]">Wholesale Product Listings</h2>
      <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {listingsRes?.results?.map((item) => (
          <div key={item.id} className="dealbay-card flex flex-col justify-between overflow-hidden">
            <div>
              <img
                src={resolveMediaUrl(item.primary_image, "/images/placeholders/b2b.png")}
                alt={item.title}
                className="aspect-[16/10] w-full object-cover"
              />
              <div className="p-5">
                <span className="text-xs font-semibold text-[#1769AA]">{item.category_name}</span>
                <h3 className="mt-1 text-base font-bold text-slate-900">{item.title}</h3>
                <p className="mt-1 flex items-center gap-1 text-xs font-medium text-slate-600">
                  {item.company_name} {item.business_verified && <BadgeCheck className="h-3.5 w-3.5 text-[#1769AA]" />} • {item.city}
                </p>
                <p className="mt-2 text-lg font-extrabold text-[#123B63]">
                  {formatINR(item.price_min)} – {formatINR(item.price_max)}
                  <span className="ml-1 text-xs font-normal text-slate-500">/ {item.unit_label}</span>
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  MOQ: <strong>{item.min_order_quantity} {item.unit_label}</strong> • Lead time: {item.lead_time_days} days
                </p>
              </div>
            </div>
            <div className="border-t border-slate-100 p-4">
              <button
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

      {/* Verified Businesses */}
      <h2 className="mt-10 text-xl font-bold text-[#123B63]">Verified Indian Businesses</h2>
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        {businessesRes?.results?.map((biz) => (
          <Link key={biz.id} href={`/b2b/businesses?slug=${biz.slug}`} className="dealbay-card-hover flex items-start gap-4 p-5">
            <img src={resolveMediaUrl(biz.logo_url, "/images/placeholders/b2b.png")} alt={biz.company_name} className="h-16 w-16 rounded-xl object-cover" />
            <div>
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#1769AA]" />
                <h3 className="font-bold text-slate-900">{biz.company_name}</h3>
                {biz.is_verified && <BadgeCheck className="h-4 w-4 text-[#1769AA]" />}
              </div>
              <p className="text-xs font-semibold text-[#1769AA]">{biz.business_type.toUpperCase()} • {biz.industry}</p>
              <p className="mt-1 line-clamp-2 text-xs text-slate-600">{biz.description}</p>
              <p className="mt-1 text-xs text-slate-500">{biz.city}, {biz.state}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* RFQ Modal */}
      {selectedListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleRfqSubmit} className="dealbay-card w-full max-w-md space-y-4 p-6">
            <h3 className="text-lg font-bold text-[#123B63]">Request Quotation</h3>
            <p className="text-xs text-slate-600">
              Supplier: <strong>{selectedListing.company_name}</strong> — {selectedListing.title}
            </p>
            <div>
              <label className="mb-1 block text-xs font-semibold">Quantity ({selectedListing.unit_label})</label>
              <input type="number" min={1} required value={rfqQty} onChange={(e) => setRfqQty(Number(e.target.value))} className="dealbay-input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Delivery City</label>
              <input required value={rfqCity} onChange={(e) => setRfqCity(e.target.value)} className="dealbay-input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Specifications / Notes</label>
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
