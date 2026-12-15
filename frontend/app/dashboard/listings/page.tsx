"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { INDIAN_CITIES, INDIAN_STATES } from "@/lib/utilities";
import { StatusBadge } from "@/components/common/StatusBadge";

interface Submission {
  id: number;
  module: string;
  target_type: string;
  target_id: number;
  title_snapshot: string;
  status: string;
  rejection_reason: string;
  changes_requested_notes: string;
  updated_at: string;
}

export default function DashboardListingsPage() {
  const [kind, setKind] = useState<"product" | "b2b" | "job" | "service" | "course">("product");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("1499");
  const [categoryId, setCategoryId] = useState("1");
  const [city, setCity] = useState("Hyderabad");
  const [state, setState] = useState("Telangana");
  const [extraField, setExtraField] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const { data: submissions, refetch } = useQuery({
    queryKey: ["my-submissions"],
    queryFn: () => api.get<{ results: Submission[] }>("/management/my-submissions/"),
  });

  const { data: shopCats } = useQuery({
    queryKey: ["cat-shop"],
    queryFn: () => api.get<{ id: number; name: string }[]>("/shopping/categories/"),
  });
  const { data: b2bCats } = useQuery({
    queryKey: ["cat-b2b"],
    queryFn: () => api.get<{ id: number; name: string }[]>("/b2b/categories/"),
  });
  const { data: jobCats } = useQuery({
    queryKey: ["cat-job"],
    queryFn: () => api.get<{ id: number; name: string }[]>("/jobs/categories/"),
  });
  const { data: svcCats } = useQuery({
    queryKey: ["cat-svc"],
    queryFn: () => api.get<{ id: number; name: string }[]>("/services/categories/"),
  });
  const { data: eduCats } = useQuery({
    queryKey: ["cat-edu"],
    queryFn: () => api.get<{ id: number; name: string }[]>("/education/categories/"),
  });

  const activeCategories =
    kind === "product"
      ? shopCats
      : kind === "b2b"
      ? b2bCats
      : kind === "job"
      ? jobCats
      : kind === "service"
      ? svcCats
      : eduCats;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    const cat = Number(categoryId || activeCategories?.[0]?.id || 1);
    try {
      if (kind === "product") {
        await api.post("/shopping/products/", {
          category: cat,
          title,
          brand: extraField || "DealBay Retail",
          description,
          price,
          stock_quantity: 10,
          city,
          state,
          image_urls: ["/images/placeholders/shopping.png"],
          submit_for_approval: true,
        });
      } else if (kind === "b2b") {
        await api.post("/b2b/listings/", {
          category: cat,
          title,
          description,
          min_order_quantity: 50,
          unit_label: "Units",
          price_min: price,
          price_max: String(Number(price) + 100),
          city,
          state,
          image_urls: ["/images/placeholders/b2b.png"],
          submit_for_approval: true,
        });
      } else if (kind === "job") {
        await api.post("/jobs/listings/", {
          category: cat,
          title,
          description,
          qualifications: "Graduate / B.Tech",
          skills_required: extraField || "Communication, Problem Solving",
          salary_min_inr: Number(price) || 400000,
          salary_max_inr: (Number(price) || 400000) + 300000,
          city,
          state,
          submit_for_approval: true,
        });
      } else if (kind === "service") {
        await api.post("/services/listings/", {
          category: cat,
          title,
          description,
          base_price: price,
          city,
          state,
          image_url: "/images/modules/services.png",
          submit_for_approval: true,
        });
      } else if (kind === "course") {
        await api.post("/education/courses/", {
          category: cat,
          title,
          subtitle: extraField || "Practical Skill Program",
          description,
          price,
          thumbnail_url: "/images/modules/education.png",
          submit_for_approval: true,
        });
      }
      setMsg("Submitted for DealBay admin approval! Track status in the table below.");
      setTitle("");
      setDescription("");
      refetch();
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Failed to submit listing.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="dealbay-card p-6">
        <h1 className="text-xl font-bold text-[#123B63]">Post Your Ad / Create Listing</h1>
        <p className="mt-1 text-xs text-slate-600">
          Every submission enters the DealBay moderation queue and goes public upon admin approval.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {[
            { id: "product", label: "Sell Product" },
            { id: "b2b", label: "B2B Wholesale" },
            { id: "job", label: "Post Job" },
            { id: "service", label: "Offer Service" },
            { id: "course", label: "Create Course" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setKind(t.id as typeof kind)}
              className={kind === t.id ? "dealbay-btn-primary px-4 py-2 text-xs" : "dealbay-btn-secondary px-4 py-2 text-xs"}
            >
              {t.label}
            </button>
          ))}
        </div>

        {msg && <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}
        {err && <div className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</div>}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Listing Title" className="dealbay-input" />
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="dealbay-input">
              {activeCategories?.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              required
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder={kind === "job" ? "Min Salary (INR/yr)" : "Price (INR)"}
              className="dealbay-input"
            />
            <select value={city} onChange={(e) => setCity(e.target.value)} className="dealbay-input">
              {INDIAN_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={state} onChange={(e) => setState(e.target.value)} className="dealbay-input">
              {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <input
            value={extraField}
            onChange={(e) => setExtraField(e.target.value)}
            placeholder={kind === "job" ? "Required Skills" : kind === "course" ? "Course Subtitle" : "Brand / Tagline (optional)"}
            className="dealbay-input"
          />
          <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Detailed description..." className="dealbay-input" />
          <button type="submit" className="dealbay-btn-primary">Submit for Approval</button>
        </form>
      </div>

      <div className="dealbay-card p-6">
        <h2 className="text-lg font-bold text-[#123B63]">My Listing Approval Tracker</h2>
        <div className="mt-4 space-y-3">
          {submissions?.results?.length ? (
            submissions.results.map((s) => (
              <div key={s.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase text-[#1769AA]">
                      {s.module} • {s.target_type.replace("_", " ")}
                    </span>
                    <h3 className="font-bold text-slate-900">{s.title_snapshot}</h3>
                  </div>
                  <StatusBadge status={s.status} />
                </div>
                {s.rejection_reason && (
                  <p className="mt-2 rounded-lg bg-red-50 p-2 text-xs text-red-700">
                    Rejection Reason: {s.rejection_reason}
                  </p>
                )}
                {s.changes_requested_notes && (
                  <p className="mt-2 rounded-lg bg-orange-50 p-2 text-xs text-orange-700">
                    Changes Requested: {s.changes_requested_notes}
                  </p>
                )}
              </div>
            ))
          ) : (
            <p className="text-sm text-slate-500">No submissions yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
