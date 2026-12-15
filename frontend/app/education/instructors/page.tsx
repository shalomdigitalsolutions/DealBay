"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { StatusBadge } from "@/components/common/StatusBadge";

export default function InstructorsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [headline, setHeadline] = useState("");
  const [expertise, setExpertise] = useState("");
  const [bio, setBio] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const { data: myInstructor, refetch } = useQuery({
    queryKey: ["my-instructor", user?.id],
    queryFn: () => api.get<{ results: { id: number; display_name: string; status: string }[] }>("/education/instructors/?mine=1"),
    enabled: Boolean(user),
  });

  const { data: instructors } = useQuery({
    queryKey: ["public-instructors"],
    queryFn: () => api.get<{ results: { id: number; display_name: string; headline: string; expertise: string; is_verified: boolean; bio: string }[] }>("/education/instructors/", { skipAuth: true }),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return router.push("/login?next=/education/instructors");
    setErr("");
    setMsg("");
    try {
      await api.post("/education/instructors/", { display_name: displayName, headline, expertise, bio });
      setMsg("Instructor application submitted for admin verification!");
      refetch();
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Submission failed.");
    }
  };

  return (
    <div className="dealbay-container grid grid-cols-1 gap-8 py-10 lg:grid-cols-12">
      <div className="dealbay-card p-6 lg:col-span-6">
        <h1 className="text-2xl font-extrabold text-[#123B63]">Become a DealBay Instructor</h1>
        <p className="mt-1 text-sm text-slate-600">Teach Python, Web Dev, Design, Marketing, or Vocational Skills across India.</p>
        {myInstructor?.results?.[0] && (
          <div className="mt-4 flex items-center justify-between rounded-xl bg-[#EAF3FC] p-3 text-sm">
            <strong>{myInstructor.results[0].display_name}</strong>
            <StatusBadge status={myInstructor.results[0].status} />
          </div>
        )}
        {msg && <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}
        {err && <div className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</div>}
        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Instructor Display Name" className="dealbay-input" />
          <input required value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="Professional Headline" className="dealbay-input" />
          <input required value={expertise} onChange={(e) => setExpertise(e.target.value)} placeholder="Core Expertise (e.g. Python, Data Analytics)" className="dealbay-input" />
          <textarea required rows={3} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Teaching experience and background..." className="dealbay-input" />
          <button type="submit" className="dealbay-btn-primary w-full">Submit Instructor Application</button>
        </form>
      </div>

      <div className="space-y-3 lg:col-span-6">
        <h2 className="text-xl font-bold text-[#123B63]">Verified Instructors</h2>
        {instructors?.results?.map((ins) => (
          <div key={ins.id} className="dealbay-card p-5">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-slate-900">{ins.display_name}</h3>
              {ins.is_verified && <BadgeCheck className="h-4 w-4 text-[#1769AA]" />}
            </div>
            <p className="text-xs font-semibold text-[#1769AA]">{ins.headline}</p>
            <p className="mt-1 text-xs text-slate-500">Expertise: {ins.expertise}</p>
            <p className="mt-2 text-sm text-slate-600">{ins.bio}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
