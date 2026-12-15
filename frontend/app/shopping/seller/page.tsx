"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, LayoutDashboard, Store } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { INDIAN_CITIES, INDIAN_STATES, resolveMediaUrl } from "@/lib/utilities";
import { StatusBadge } from "@/components/common/StatusBadge";
import type { ShoppingSeller } from "@/types/dealbay";

export default function SellerOnboardingPage() {
  const { user } = useAuth();
  const router = useRouter();

  const [storeName, setStoreName] = useState("");
  const [businessType, setBusinessType] = useState("Proprietorship");
  const [ownerName, setOwnerName] = useState(user?.full_name || "");
  const [contactEmail, setContactEmail] = useState(user?.email || "");
  const [contactMobile, setContactMobile] = useState(user?.mobile || "");
  const [businessAddress, setBusinessAddress] = useState("");
  const [gstNumber, setGstNumber] = useState("");
  const [panMasked, setPanMasked] = useState("");
  const [bankMasked, setBankMasked] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [city, setCity] = useState("Hyderabad");
  const [state, setState] = useState("Telangana");
  const [description, setDescription] = useState("");
  const [docUrl, setDocUrl] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const { data: mySeller, refetch } = useQuery({
    queryKey: ["my-seller-profile", user?.id],
    queryFn: () => api.get<ShoppingSeller | null>("/shopping/sellers/?mine=1"),
    enabled: Boolean(user),
  });

  const { data: sellersList } = useQuery({
    queryKey: ["public-sellers"],
    queryFn: () => api.get<{ results: ShoppingSeller[] }>("/shopping/sellers/", { skipAuth: true }),
  });

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>, target: "doc" | "logo") => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await api.upload(file, target === "doc" ? "seller_docs" : "seller_logos", target === "doc" ? "document" : "image");
      if (target === "doc") setDocUrl(url);
      else setLogoUrl(url);
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Upload failed.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return router.push("/login?next=/shopping/seller");
    setErr("");
    setMsg("");
    try {
      await api.post("/shopping/sellers/", {
        store_name: storeName,
        business_type: businessType,
        owner_name: ownerName || user.full_name,
        contact_email: contactEmail || user.email,
        contact_mobile: contactMobile || user.mobile,
        business_address: businessAddress,
        gst_number: gstNumber,
        pan_number_masked: panMasked,
        bank_account_masked: bankMasked,
        ifsc_code: ifsc,
        city,
        state,
        description,
        document_url: docUrl,
        logo_url: logoUrl,
      });
      setMsg("Seller application submitted for DealBay admin verification!");
      refetch();
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Submission failed.");
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#123B63] p-5 text-white sm:p-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-amber-300">DealBay Shopping Seller Hub</span>
          <h1 className="mt-1 text-xl font-extrabold sm:text-2xl">Sell to Millions Across India</h1>
          <p className="mt-1 text-xs text-blue-100">Use your existing DealBay account to register your storefront.</p>
        </div>
        {mySeller && (
          <Link href="/shopping/seller/dashboard" className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-amber-300 sm:w-auto">
            <LayoutDashboard className="h-4 w-4" /> Open Seller Dashboard
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 lg:col-span-7">
          <div className="flex items-center gap-2 text-[#1769AA]">
            <Store className="h-5 w-5" />
            <h2 className="text-xl font-extrabold text-[#123B63]">Seller Application</h2>
          </div>

          {mySeller && (
            <div className="mt-4 rounded-xl border border-blue-200 bg-[#EAF3FC] p-4 text-sm">
              <div className="flex items-center justify-between">
                <strong>{mySeller.store_name}</strong>
                <StatusBadge status={mySeller.status} />
              </div>
              {mySeller.rejection_reason && (
                <p className="mt-1 text-xs text-red-700">Rejection reason: {mySeller.rejection_reason}</p>
              )}
            </div>
          )}

          {msg && <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}
          {err && <div className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</div>}

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input required value={storeName} onChange={(e) => setStoreName(e.target.value)} placeholder="Business / Store Name" className="dealbay-input" />
              <select value={businessType} onChange={(e) => setBusinessType(e.target.value)} className="dealbay-input">
                <option value="Proprietorship">Proprietorship</option>
                <option value="Partnership">Partnership</option>
                <option value="Private Limited">Private Limited</option>
                <option value="LLP">LLP</option>
                <option value="Artisan / Weaver">Artisan / Weaver</option>
              </select>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="Owner Name" className="dealbay-input" />
              <input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="Business Email" className="dealbay-input" />
              <input value={contactMobile} onChange={(e) => setContactMobile(e.target.value)} placeholder="Business Mobile" className="dealbay-input" />
            </div>
            <input required value={businessAddress} onChange={(e) => setBusinessAddress(e.target.value)} placeholder="Registered Business Address" className="dealbay-input" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input value={gstNumber} onChange={(e) => setGstNumber(e.target.value)} placeholder="GSTIN (if applicable)" className="dealbay-input" />
              <input value={panMasked} onChange={(e) => setPanMasked(e.target.value)} placeholder="PAN / Business ID (masked e.g. XXXXX1234A)" className="dealbay-input" />
              <input value={bankMasked} onChange={(e) => setBankMasked(e.target.value)} placeholder="Settlement Account (last 4 digits e.g. XXXX8910)" className="dealbay-input" />
              <input value={ifsc} onChange={(e) => setIfsc(e.target.value)} placeholder="Bank IFSC Code" className="dealbay-input" />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select value={city} onChange={(e) => setCity(e.target.value)} className="dealbay-input">
                {INDIAN_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={state} onChange={(e) => setState(e.target.value)} className="dealbay-input">
                {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe your catalog and fulfillment standards..." className="dealbay-input" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Business Logo</label>
                <input type="file" accept="image/*" onChange={(e) => handleUpload(e, "logo")} className="w-full text-xs text-slate-600" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">PAN / GST Document</label>
                <input type="file" onChange={(e) => handleUpload(e, "doc")} className="w-full text-xs text-slate-600" />
              </div>
            </div>
            <button type="submit" className="dealbay-btn-primary w-full py-3">Submit Seller Registration</button>
          </form>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <h2 className="text-xl font-extrabold text-[#123B63]">Verified Shopping Storefronts</h2>
          {sellersList?.results?.map((s) => (
            <div key={s.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <img
                src={resolveMediaUrl(s.logo_url, "/images/shopping/promotional/fallback-product.jpg")}
                alt={s.store_name}
                loading="lazy"
                onError={(e) => {
                  e.currentTarget.src = "/images/shopping/promotional/fallback-product.jpg";
                }}
                className="h-28 w-full bg-slate-50 object-cover"
              />
              <div className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-900">{s.store_name}</h3>
                    {s.is_verified && <BadgeCheck className="h-4 w-4 text-[#1769AA]" />}
                  </div>
                  <Link href={`/shopping/products?seller=${s.slug}`} className="text-xs font-bold text-[#1769AA] hover:underline">
                    Visit Store →
                  </Link>
                </div>
                <p className="mt-1 text-xs text-slate-500">{s.city}, {s.state} • {s.product_count} live products</p>
                <p className="mt-2 text-xs text-slate-600">{s.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
