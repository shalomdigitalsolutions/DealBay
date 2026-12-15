"use client";

import React, { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Ban, Flag, Heart, Lock, Phone } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { resolveMediaUrl } from "@/lib/utilities";
import type { MatrimonyProfile } from "@/types/dealbay";

export default function MatrimonyProfileDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [message, setMessage] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [err, setErr] = useState("");

  const { data: profile, isLoading } = useQuery({
    queryKey: ["matrimony-profile", id, user?.id],
    queryFn: () => api.get<MatrimonyProfile>(`/matrimony/profiles/${id}/`),
  });

  const handleInterest = async () => {
    if (!user) return router.push(`/login?next=${encodeURIComponent(`/matrimony/profile/${id}`)}`);
    setErr("");
    setStatusMsg("");
    try {
      await api.post("/matrimony/interests/", { recipient: Number(id), message });
      setStatusMsg("Interest sent! You can track responses in Dashboard → My Interests.");
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Could not send interest.");
    }
  };

  const handleBlock = async () => {
    if (!user) return router.push(`/login?next=${encodeURIComponent(`/matrimony/profile/${id}`)}`);
    await api.post("/matrimony/block/", { profile_id: Number(id), reason: "User privacy preference" });
    setStatusMsg("Profile blocked. They can no longer view or contact you.");
  };

  const handleReport = async () => {
    if (!user) return router.push(`/login?next=${encodeURIComponent(`/matrimony/profile/${id}`)}`);
    const reason = window.prompt("Please describe why you are reporting this profile:");
    if (!reason) return;
    await api.post("/matrimony/reports/", { reported_profile: Number(id), reason, details: reason });
    setStatusMsg("Report submitted to DealBay Matrimony moderation.");
  };

  if (isLoading) return <div className="dealbay-container py-10 text-sm text-slate-500">Loading profile...</div>;
  if (!profile) return <div className="dealbay-container py-10 text-sm text-red-600">Profile unavailable.</div>;

  return (
    <div className="dealbay-container py-10">
      <div className="dealbay-card grid grid-cols-1 gap-8 p-6 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <img
            src={resolveMediaUrl(profile.primary_photo, "/images/placeholders/matrimony-private.png")}
            alt={profile.display_name}
            className="aspect-[4/4] w-full rounded-2xl object-cover"
          />
          <p className="mt-2 text-center text-xs text-slate-500">
            Photo Visibility: <strong className="uppercase">{profile.photo_visibility.replace("_", " ")}</strong>
          </p>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-extrabold text-[#123B63]">{profile.display_name}</h1>
              {profile.is_verified && <BadgeCheck className="h-5 w-5 text-[#1769AA]" />}
              {profile.is_demo && (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                  Demo Profile
                </span>
              )}
            </div>
            <span className="rounded-xl bg-[#EAF3FC] px-3 py-1 text-xs font-bold text-[#1769AA]">
              ID: {profile.profile_code}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#F7F9FC] p-4 text-sm sm:grid-cols-3">
            <div><span className="text-xs text-slate-500">Age / Marital</span><p className="font-semibold">{profile.age} yrs • {profile.marital_status}</p></div>
            <div><span className="text-xs text-slate-500">Education</span><p className="font-semibold">{profile.education}</p></div>
            <div><span className="text-xs text-slate-500">Occupation</span><p className="font-semibold">{profile.occupation}</p></div>
            <div><span className="text-xs text-slate-500">Location</span><p className="font-semibold">{profile.city}, {profile.state}</p></div>
            <div><span className="text-xs text-slate-500">Mother Tongue</span><p className="font-semibold">{profile.mother_tongue || "Not specified"}</p></div>
            <div><span className="text-xs text-slate-500">Income Range</span><p className="font-semibold">{profile.annual_income_range || "Private"}</p></div>
          </div>

          <div>
            <h2 className="text-sm font-bold uppercase text-[#123B63]">About</h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-700">{profile.about_me}</p>
          </div>

          {profile.family_details && (
            <div>
              <h2 className="text-sm font-bold uppercase text-[#123B63]">Family Details</h2>
              <p className="mt-1 text-sm text-slate-700">{profile.family_details}</p>
            </div>
          )}

          <div className="rounded-xl border border-blue-200 bg-[#EAF3FC]/50 p-4 text-sm">
            {profile.contact_phone ? (
              <p className="flex items-center gap-2 font-semibold text-emerald-700">
                <Phone className="h-4 w-4" /> Mutual Match Contact: {profile.contact_phone}
              </p>
            ) : (
              <p className="flex items-center gap-2 text-slate-700">
                <Lock className="h-4 w-4 text-[#1769AA]" /> Contact details are protected and shared only after mutual interest acceptance.
              </p>
            )}
          </div>

          {statusMsg && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{statusMsg}</div>}
          {err && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</div>}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Optional introductory note..."
              className="dealbay-input flex-1"
            />
            <button onClick={handleInterest} className="dealbay-btn-primary shrink-0">
              <Heart className="h-4 w-4" /> Send Interest
            </button>
          </div>

          <div className="flex gap-4 pt-2 text-xs">
            <button onClick={handleBlock} className="inline-flex items-center gap-1 text-slate-600 hover:text-red-600">
              <Ban className="h-3.5 w-3.5" /> Block Profile
            </button>
            <button onClick={handleReport} className="inline-flex items-center gap-1 text-slate-600 hover:text-red-600">
              <Flag className="h-3.5 w-3.5" /> Report Profile
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
