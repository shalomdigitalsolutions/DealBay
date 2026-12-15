"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { INDIAN_CITIES, INDIAN_STATES } from "@/lib/utilities";
import { StatusBadge } from "@/components/common/StatusBadge";
import type { MatrimonyProfile } from "@/types/dealbay";

interface InterestItem {
  id: number;
  status: string;
  message: string;
  sender_profile: MatrimonyProfile;
  recipient_profile: MatrimonyProfile;
}

export default function DashboardInterestsPage() {
  const [displayName, setDisplayName] = useState("");
  const [gender, setGender] = useState("male");
  const [age, setAge] = useState(27);
  const [education, setEducation] = useState("");
  const [occupation, setOccupation] = useState("");
  const [city, setCity] = useState("Hyderabad");
  const [state, setState] = useState("Telangana");
  const [aboutMe, setAboutMe] = useState("");
  const [photoVis, setPhotoVis] = useState("members_only");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const { data: myProfileRes, refetch: refetchMine } = useQuery({
    queryKey: ["my-matrimony-profile"],
    queryFn: () => api.get<{ results: MatrimonyProfile[] }>("/matrimony/profiles/?mine=1"),
  });

  const { data: interestsRes, refetch: refetchInterests } = useQuery({
    queryKey: ["my-matrimony-interests"],
    queryFn: () => api.get<{ results: InterestItem[] }>("/matrimony/interests/"),
  });

  const myProfile = myProfileRes?.results?.[0];

  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      await api.post("/matrimony/profiles/", {
        display_name: displayName,
        gender,
        age,
        education,
        occupation,
        city,
        state,
        about_me: aboutMe,
        photo_visibility: photoVis,
        is_public_preview: true,
      });
      setMsg("Matrimonial profile submitted for admin moderation!");
      refetchMine();
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Failed to save profile.");
    }
  };

  const decideInterest = async (id: number, decision: "accept" | "reject" | "withdraw") => {
    await api.post(`/matrimony/interests/${id}/decision/`, { decision });
    setMsg(`Interest ${decision}ed.`);
    refetchInterests();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#123B63]">Matrimony Profile &amp; Match Interests</h1>
      {msg && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}
      {err && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</div>}

      <div className="dealbay-card p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#123B63]">My Matrimony Profile &amp; Privacy</h2>
          {myProfile && <StatusBadge status={(myProfile as unknown as { status: string }).status || "pending_review"} />}
        </div>

        {myProfile ? (
          <div className="mt-3 rounded-xl bg-[#F7F9FC] p-4 text-sm">
            <p className="font-bold text-slate-900">
              {myProfile.display_name} ({myProfile.profile_code}) • {myProfile.age} yrs
            </p>
            <p className="text-slate-600">{myProfile.education} • {myProfile.occupation} • {myProfile.city}</p>
            <p className="mt-1 text-xs text-[#1769AA]">Photo Visibility: {myProfile.photo_visibility}</p>
          </div>
        ) : (
          <form onSubmit={handleCreateProfile} className="mt-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Display Name" className="dealbay-input" />
              <select value={gender} onChange={(e) => setGender(e.target.value)} className="dealbay-input">
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
              <input type="number" min={18} max={85} value={age} onChange={(e) => setAge(Number(e.target.value))} placeholder="Age" className="dealbay-input" />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input required value={education} onChange={(e) => setEducation(e.target.value)} placeholder="Education (e.g. B.Tech / MBA)" className="dealbay-input" />
              <input required value={occupation} onChange={(e) => setOccupation(e.target.value)} placeholder="Occupation" className="dealbay-input" />
              <select value={city} onChange={(e) => setCity(e.target.value)} className="dealbay-input">
                {INDIAN_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={state} onChange={(e) => setState(e.target.value)} className="dealbay-input">
                {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <select value={photoVis} onChange={(e) => setPhotoVis(e.target.value)} className="dealbay-input">
              <option value="public">Photos: Visible to Public Previews</option>
              <option value="members_only">Photos: Registered Members Only</option>
              <option value="accepted_only">Photos: Accepted Matches Only</option>
            </select>
            <textarea required rows={3} value={aboutMe} onChange={(e) => setAboutMe(e.target.value)} placeholder="About you & family values..." className="dealbay-input" />
            <button type="submit" className="dealbay-btn-primary">Create Matrimony Profile</button>
          </form>
        )}
      </div>

      <div className="dealbay-card space-y-3 p-6">
        <h2 className="text-lg font-bold text-[#123B63]">Interests &amp; Mutual Matches</h2>
        {interestsRes?.results?.length ? (
          interestsRes.results.map((item) => {
            const isIncoming = myProfile && item.recipient_profile.id === myProfile.id;
            const other = isIncoming ? item.sender_profile : item.recipient_profile;
            return (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
                <div>
                  <Link href={`/matrimony/profile/${other.id}`} className="font-bold text-[#123B63] hover:underline">
                    {other.display_name} ({other.age} yrs • {other.city})
                  </Link>
                  <p className="text-xs text-slate-500">
                    {isIncoming ? "Incoming interest" : "Sent interest"} {item.message ? `— "${item.message}"` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={item.status} />
                  {isIncoming && item.status === "pending" && (
                    <>
                      <button onClick={() => decideInterest(item.id, "accept")} className="dealbay-btn-primary px-3 py-1 text-xs">Accept</button>
                      <button onClick={() => decideInterest(item.id, "reject")} className="rounded-lg border border-red-200 px-3 py-1 text-xs text-red-600">Reject</button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <p className="text-sm text-slate-500">No interests sent or received yet.</p>
        )}
      </div>
    </div>
  );
}
