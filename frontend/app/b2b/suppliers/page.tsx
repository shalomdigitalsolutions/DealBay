"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { INDIAN_CITIES, INDIAN_STATES } from "@/lib/utilities";
import { StatusBadge } from "@/components/common/StatusBadge";

export default function B2BSuppliersPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [companyName, setCompanyName] = useState("");
  const [businessType, setBusinessType] = useState("wholesaler");
  const [industry, setIndustry] = useState("");
  const [gstNumber, setGstNumber] = useState("");
  const [city, setCity] = useState("Hyderabad");
  const [state, setState] = useState("Telangana");
  const [description, setDescription] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const { data: myBiz, refetch } = useQuery({
    queryKey: ["my-b2b-profile", user?.id],
    queryFn: () => api.get<{ results: { id: number; company_name: string; status: string }[] }>("/b2b/businesses/?mine=1"),
    enabled: Boolean(user),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return router.push("/login?next=/b2b/suppliers");
    setErr("");
    setMsg("");
    try {
      await api.post("/b2b/businesses/", {
        company_name: companyName,
        business_type: businessType,
        industry,
        gst_number: gstNumber,
        city,
        state,
        description,
      });
      setMsg("Business registration submitted for admin verification!");
      refetch();
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Failed to register business.");
    }
  };

  return (
    <div className="dealbay-container py-10">
      <div className="dealbay-card mx-auto max-w-2xl p-7">
        <h1 className="text-2xl font-extrabold text-[#123B63]">Register Your B2B Business / Supplier Profile</h1>
        <p className="mt-1 text-sm text-slate-600">
          Verified Indian manufacturers, wholesalers, and distributors can list bulk products and quote buyers.
        </p>

        {myBiz?.results?.[0] && (
          <div className="mt-4 flex items-center justify-between rounded-xl bg-[#EAF3FC] p-3.5 text-sm">
            <strong>{myBiz.results[0].company_name}</strong>
            <StatusBadge status={myBiz.results[0].status} />
          </div>
        )}
        {msg && <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}
        {err && <div className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</div>}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <input required value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Registered Company Name" className="dealbay-input" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <select value={businessType} onChange={(e) => setBusinessType(e.target.value)} className="dealbay-input">
              <option value="manufacturer">Manufacturer</option>
              <option value="wholesaler">Wholesaler</option>
              <option value="supplier">Supplier</option>
              <option value="distributor">Distributor</option>
            </select>
            <input required value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="Industry (e.g. Textiles, Packaging)" className="dealbay-input" />
          </div>
          <input value={gstNumber} onChange={(e) => setGstNumber(e.target.value)} placeholder="GSTIN Number" className="dealbay-input" />
          <div className="grid grid-cols-2 gap-3">
            <select value={city} onChange={(e) => setCity(e.target.value)} className="dealbay-input">
              {INDIAN_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={state} onChange={(e) => setState(e.target.value)} className="dealbay-input">
              {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Company capabilities, capacity, and certifications..." className="dealbay-input" />
          <button type="submit" className="dealbay-btn-primary w-full">Submit Business Profile</button>
        </form>
      </div>
    </div>
  );
}
