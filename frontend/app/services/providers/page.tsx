"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { INDIAN_CITIES, INDIAN_STATES } from "@/lib/utilities";
import { StatusBadge } from "@/components/common/StatusBadge";

export default function ServiceProvidersPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [businessName, setBusinessName] = useState("");
  const [tagline, setTagline] = useState("");
  const [experience, setExperience] = useState(3);
  const [city, setCity] = useState("Hyderabad");
  const [state, setState] = useState("Telangana");
  const [bio, setBio] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const { data: myProvider, refetch } = useQuery({
    queryKey: ["my-service-provider", user?.id],
    queryFn: () => api.get<{ results: { id: number; business_name: string; status: string }[] }>("/services/providers/?mine=1"),
    enabled: Boolean(user),
  });

  const { data: providers } = useQuery({
    queryKey: ["public-providers"],
    queryFn: () => api.get<{ results: { id: number; business_name: string; tagline: string; city: string; state: string; is_verified: boolean; rating_avg: string }[] }>("/services/providers/", { skipAuth: true }),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return router.push("/login?next=/services/providers");
    setErr("");
    setMsg("");
    try {
      await api.post("/services/providers/", {
        business_name: businessName,
        tagline,
        experience_years: experience,
        city,
        state,
        bio,
      });
      setMsg("Service provider application submitted for verification!");
      refetch();
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Failed to register provider.");
    }
  };

  return (
    <div className="dealbay-container grid grid-cols-1 gap-8 py-10 lg:grid-cols-12">
      <div className="dealbay-card p-6 lg:col-span-6">
        <h1 className="text-2xl font-extrabold text-[#123B63]">Join as a Local Service Provider</h1>
        <p className="mt-1 text-sm text-slate-600">Offer verified home, repair, or event services in your Indian city.</p>
        {myProvider?.results?.[0] && (
          <div className="mt-4 flex items-center justify-between rounded-xl bg-[#EAF3FC] p-3 text-sm">
            <strong>{myProvider.results[0].business_name}</strong>
            <StatusBadge status={myProvider.results[0].status} />
          </div>
        )}
        {msg && <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}
        {err && <div className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</div>}
        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <input required value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder="Business / Technician Name" className="dealbay-input" />
          <input value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="Short tagline (e.g. Certified Electrician in 60 mins)" className="dealbay-input" />
          <div className="grid grid-cols-3 gap-3">
            <input type="number" min={0} value={experience} onChange={(e) => setExperience(Number(e.target.value))} placeholder="Exp (yrs)" className="dealbay-input" />
            <select value={city} onChange={(e) => setCity(e.target.value)} className="dealbay-input">
              {INDIAN_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={state} onChange={(e) => setState(e.target.value)} className="dealbay-input">
              {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <textarea required rows={3} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Describe your expertise and service guarantee..." className="dealbay-input" />
          <button type="submit" className="dealbay-btn-primary w-full">Submit Provider Application</button>
        </form>
      </div>

      <div className="space-y-3 lg:col-span-6">
        <h2 className="text-xl font-bold text-[#123B63]">Verified Local Providers</h2>
        {providers?.results?.map((p) => (
          <div key={p.id} className="dealbay-card p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-900">{p.business_name}</h3>
                {p.is_verified && <BadgeCheck className="h-4 w-4 text-[#1769AA]" />}
              </div>
              <span className="text-xs font-bold text-amber-600">{p.rating_avg} ★</span>
            </div>
            <p className="mt-1 text-xs text-[#1769AA]">{p.tagline}</p>
            <p className="mt-1 text-xs text-slate-500">{p.city}, {p.state}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
