"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { INDIAN_CITIES, INDIAN_STATES } from "@/lib/utilities";
import { StatusBadge } from "@/components/common/StatusBadge";

export default function JobCompaniesPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [companyName, setCompanyName] = useState("");
  const [industry, setIndustry] = useState("");
  const [city, setCity] = useState("Hyderabad");
  const [state, setState] = useState("Telangana");
  const [description, setDescription] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const { data: myEmployer, refetch } = useQuery({
    queryKey: ["my-employer", user?.id],
    queryFn: () => api.get<{ results: { id: number; company_name: string; status: string }[] }>("/jobs/employers/?mine=1"),
    enabled: Boolean(user),
  });

  const { data: companies } = useQuery({
    queryKey: ["public-employers"],
    queryFn: () => api.get<{ results: { id: number; company_name: string; industry: string; city: string; state: string; is_verified: boolean; description: string }[] }>("/jobs/employers/", { skipAuth: true }),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return router.push("/login?next=/jobs/companies");
    setErr("");
    setMsg("");
    try {
      await api.post("/jobs/employers/", { company_name: companyName, industry, city, state, description });
      setMsg("Employer registration submitted for admin verification!");
      refetch();
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Failed to register employer.");
    }
  };

  return (
    <div className="dealbay-container grid grid-cols-1 gap-8 py-10 lg:grid-cols-12">
      <div className="dealbay-card p-6 lg:col-span-6">
        <h1 className="text-2xl font-extrabold text-[#123B63]">Register as a DealBay Employer</h1>
        <p className="mt-1 text-sm text-slate-600">Post verified vacancies and shortlist candidates directly from your dashboard.</p>
        {myEmployer?.results?.[0] && (
          <div className="mt-4 flex items-center justify-between rounded-xl bg-[#EAF3FC] p-3 text-sm">
            <strong>{myEmployer.results[0].company_name}</strong>
            <StatusBadge status={myEmployer.results[0].status} />
          </div>
        )}
        {msg && <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}
        {err && <div className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</div>}
        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <input required value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Company Name" className="dealbay-input" />
          <input required value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="Industry (e.g. Software, Healthcare)" className="dealbay-input" />
          <div className="grid grid-cols-2 gap-3">
            <select value={city} onChange={(e) => setCity(e.target.value)} className="dealbay-input">
              {INDIAN_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={state} onChange={(e) => setState(e.target.value)} className="dealbay-input">
              {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="About your company..." className="dealbay-input" />
          <button type="submit" className="dealbay-btn-primary w-full">Submit Employer Profile</button>
        </form>
      </div>

      <div className="space-y-3 lg:col-span-6">
        <h2 className="text-xl font-bold text-[#123B63]">Verified Hiring Companies</h2>
        {companies?.results?.map((c) => (
          <div key={c.id} className="dealbay-card p-5">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-slate-900">{c.company_name}</h3>
              {c.is_verified && <BadgeCheck className="h-4 w-4 text-[#1769AA]" />}
            </div>
            <p className="text-xs font-semibold text-[#1769AA]">{c.industry} • {c.city}, {c.state}</p>
            <p className="mt-2 text-sm text-slate-600">{c.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
