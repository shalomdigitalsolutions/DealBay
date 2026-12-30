"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { api } from "@/lib/api";
import { formatINR, formatSalaryLPA, resolveMediaUrl } from "@/lib/utilities";
import type { B2BListing, BusinessProfile, ClassifiedAd, Course, Job, MatrimonyProfile, Product, ServiceItem } from "@/types/dealbay";

interface SearchResponse {
  query: string;
  city: string;
  results: {
    shopping?: Product[];
    classifieds?: ClassifiedAd[];
    b2b_businesses?: BusinessProfile[];
    b2b_listings?: B2BListing[];
    jobs?: Job[];
    matrimony?: MatrimonyProfile[];
    services?: ServiceItem[];
    education?: Course[];
  };
}

function SearchContent() {
  const sp = useSearchParams();
  const router = useRouter();
  const q = sp.get("q") || "";
  const city = sp.get("city") || "";
  const mod = sp.get("module") || "all";

  const [inputQ, setInputQ] = useState(q);
  const [inputCity, setInputCity] = useState(city);
  const [inputMod, setInputMod] = useState(mod);

  const { data, isLoading } = useQuery({
    queryKey: ["global-search", q, city, mod],
    queryFn: () =>
      api.get<SearchResponse>(
        `/search/?q=${encodeURIComponent(q)}&city=${encodeURIComponent(city)}&module=${encodeURIComponent(mod)}`,
        { skipAuth: true }
      ),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const p = new URLSearchParams();
    if (inputQ.trim()) p.set("q", inputQ.trim());
    if (inputCity.trim()) p.set("city", inputCity.trim());
    if (inputMod !== "all") p.set("module", inputMod);
    router.push(`/search?${p.toString()}`);
  };

  const r = data?.results || {};

  return (
    <div className="dealbay-container py-10">
      <h1 className="text-2xl font-extrabold text-[#07165B]">Global Marketplace Search</h1>
      <form onSubmit={submit} className="dealbay-card mt-4 grid grid-cols-1 gap-3 p-4 sm:grid-cols-4">
        <input
          value={inputQ}
          onChange={(e) => setInputQ(e.target.value)}
          placeholder="Keyword (e.g. Python, Saree, Electrician)"
          className="dealbay-input sm:col-span-2"
        />
        <input
          value={inputCity}
          onChange={(e) => setInputCity(e.target.value)}
          placeholder="City (e.g. Hyderabad)"
          className="dealbay-input"
        />
        <div className="flex gap-2">
          <select value={inputMod} onChange={(e) => setInputMod(e.target.value)} className="dealbay-input">
            <option value="all">All Modules</option>
            <option value="classifieds">Classifieds</option>
            <option value="shopping">Shopping</option>
            <option value="b2b">B2B</option>
            <option value="jobs">Jobs</option>
            <option value="matrimony">Matrimony</option>
            <option value="services">Services</option>
            <option value="education">Education</option>
          </select>
          <button type="submit" className="dealbay-btn-primary shrink-0 px-4">
            <Search className="h-4 w-4" />
          </button>
        </div>
      </form>

      {isLoading && <p className="mt-8 text-sm text-slate-500">Searching across all DealBay modules...</p>}

      {!isLoading && (
        <div className="mt-8 space-y-10">
          {r.classifieds && r.classifieds.length > 0 && (
            <section>
              <h2 className="text-lg font-bold text-[#07165B]">Classified Ads ({r.classifieds.length})</h2>
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {r.classifieds.map((ad) => (
                  <Link key={ad.id} href={`/classifieds/${ad.slug || ad.id}`} className="dealbay-card-hover p-3">
                    <img src={resolveMediaUrl(ad.primary_image)} alt={ad.title} className="aspect-[4/3] w-full rounded-xl object-cover" />
                    <h3 className="mt-2 line-clamp-1 text-sm font-bold text-slate-900">{ad.title}</h3>
                    <p className="text-sm font-extrabold text-[#16A34A]">{formatINR(ad.price)}</p>
                    <p className="truncate text-[11px] text-slate-500">{ad.location}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {r.shopping && r.shopping.length > 0 && (
            <section>
              <h2 className="text-lg font-bold text-[#07165B]">Shopping Products ({r.shopping.length})</h2>
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {r.shopping.map((p) => (
                  <Link key={p.id} href={`/shopping/product/${p.id}`} className="dealbay-card-hover p-3">
                    <img src={resolveMediaUrl(p.primary_image)} alt={p.title} className="aspect-[4/3] w-full rounded-xl object-cover" />
                    <h3 className="mt-2 line-clamp-1 text-sm font-bold text-slate-900">{p.title}</h3>
                    <p className="text-sm font-extrabold text-[#0879E8]">{formatINR(p.price)}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {((r.b2b_listings && r.b2b_listings.length > 0) || (r.b2b_businesses && r.b2b_businesses.length > 0)) && (
            <section>
              <h2 className="text-lg font-bold text-[#07165B]">B2B Suppliers &amp; Listings</h2>
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {r.b2b_listings?.map((b) => (
                  <Link key={b.id} href={`/b2b/products?id=${b.id}`} className="dealbay-card-hover p-4">
                    <h3 className="font-bold text-[#07165B]">{b.title}</h3>
                    <p className="text-xs text-slate-500">{b.company_name} • {b.city}</p>
                    <p className="mt-1 text-sm font-semibold text-[#0879E8]">
                      {formatINR(b.price_min)} – {formatINR(b.price_max)} (MOQ: {b.min_order_quantity})
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {r.jobs && r.jobs.length > 0 && (
            <section>
              <h2 className="text-lg font-bold text-[#07165B]">Jobs ({r.jobs.length})</h2>
              <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                {r.jobs.map((j) => (
                  <Link key={j.id} href={`/jobs/job/${j.id}`} className="dealbay-card-hover p-4">
                    <h3 className="font-bold text-[#07165B]">{j.title}</h3>
                    <p className="text-xs text-slate-500">{j.company_name} • {j.city}</p>
                    <p className="mt-1 text-sm font-semibold text-[#FF6500]">{formatSalaryLPA(j.salary_min_inr, j.salary_max_inr)}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {r.matrimony && r.matrimony.length > 0 && (
            <section>
              <h2 className="text-lg font-bold text-[#07165B]">Matrimony Profiles ({r.matrimony.length})</h2>
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {r.matrimony.map((m) => (
                  <Link key={m.id} href={`/matrimony/profile/${m.id}`} className="dealbay-card-hover p-3">
                    <img src={resolveMediaUrl(m.primary_photo, "/images/placeholders/matrimony-private.png")} alt={m.display_name} className="mb-2 aspect-[4/3] w-full rounded-xl object-cover" />
                    <h3 className="font-bold text-[#07165B]">{m.display_name} ({m.age})</h3>
                    <p className="text-xs text-[#0879E8]">{m.occupation}</p>
                    <p className="text-xs text-slate-500">{m.city}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {r.services && r.services.length > 0 && (
            <section>
              <h2 className="text-lg font-bold text-[#07165B]">Local Services ({r.services.length})</h2>
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {r.services.map((s) => (
                  <Link key={s.id} href={`/services?search=${encodeURIComponent(s.title)}`} className="dealbay-card-hover p-3">
                    <img src={resolveMediaUrl(s.image_url, "/images/modules/services.png")} alt={s.title} className="mb-2 aspect-[16/10] w-full rounded-xl object-cover" />
                    <h3 className="font-bold text-[#07165B]">{s.title}</h3>
                    <p className="text-xs text-slate-500">{s.provider_name} • {s.city}</p>
                    <p className="mt-1 text-sm font-bold text-[#0879E8]">{formatINR(s.base_price)}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {r.education && r.education.length > 0 && (
            <section>
              <h2 className="text-lg font-bold text-[#07165B]">Courses ({r.education.length})</h2>
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {r.education.map((c) => (
                  <Link key={c.id} href={`/education/course/${c.id}`} className="dealbay-card-hover p-3">
                    <img src={resolveMediaUrl(c.thumbnail_url, "/images/modules/education.png")} alt={c.title} className="mb-2 aspect-[16/10] w-full rounded-xl object-cover" />
                    <h3 className="font-bold text-[#07165B]">{c.title}</h3>
                    <p className="text-xs text-slate-500">{c.instructor_name}</p>
                    <p className="mt-1 text-sm font-bold text-[#0879E8]">{formatINR(c.price)}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {!r.classifieds?.length &&
            !r.shopping?.length &&
            !r.b2b_listings?.length &&
            !r.jobs?.length &&
            !r.matrimony?.length &&
            !r.services?.length &&
            !r.education?.length && (
              <div className="dealbay-card p-10 text-center">
                <p className="text-base font-semibold text-slate-700">No matching listings found.</p>
                <p className="mt-1 text-sm text-slate-500">Try clearing the city filter or searching a broader keyword.</p>
              </div>
            )}
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="dealbay-container py-10 text-sm text-slate-500">Loading search...</div>}>
      <SearchContent />
    </Suspense>
  );
}
