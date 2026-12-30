"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Bell, Briefcase, GraduationCap, Package, PlusCircle, Wrench } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function DashboardOverviewPage() {
  const { user } = useAuth();

  const { data: myAds } = useQuery({
    queryKey: ["dash-my-classifieds", user?.id],
    queryFn: () => api.get<{ count: number }>("/classifieds/ads/?mine=1"),
  });
  const { data: submissions } = useQuery({
    queryKey: ["dash-subs", user?.id],
    queryFn: () => api.get<{ count: number }>("/management/my-submissions/"),
  });
  const { data: apps } = useQuery({
    queryKey: ["dash-apps", user?.id],
    queryFn: () => api.get<{ count: number }>("/jobs/applications/"),
  });
  const { data: bookings } = useQuery({
    queryKey: ["dash-bookings", user?.id],
    queryFn: () => api.get<{ count: number }>("/services/bookings/"),
  });
  const { data: enrollments } = useQuery({
    queryKey: ["dash-enrollments", user?.id],
    queryFn: () => api.get<{ count: number }>("/education/enrollments/"),
  });
  const { data: notifs } = useQuery({
    queryKey: ["dash-notifs", user?.id],
    queryFn: () => api.get<{ unread_count: number }>("/notifications/?unread=1"),
  });

  if (!user) return null;

  const stats = [
    { label: "My Classified Ads", value: myAds?.count ?? 0, href: "/classifieds", icon: Package },
    { label: "My Submissions", value: submissions?.count ?? 0, href: "/dashboard/listings", icon: PlusCircle },
    { label: "Job Applications", value: apps?.count ?? 0, href: "/dashboard/applications", icon: Briefcase },
    { label: "Service Bookings", value: bookings?.count ?? 0, href: "/dashboard/bookings", icon: Wrench },
    { label: "Courses Enrolled", value: enrollments?.count ?? 0, href: "/dashboard/courses", icon: GraduationCap },
    { label: "Unread Alerts", value: notifs?.unread_count ?? 0, href: "/dashboard/notifications", icon: Bell },
  ];

  return (
    <div className="space-y-6">
      <div className="dealbay-card flex flex-col justify-between gap-4 bg-gradient-to-r from-[#07165B] to-[#0879E8] p-6 text-white sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold">Welcome back, {user.full_name}</h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-blue-100">
            Account Verification:{" "}
            {user.is_verified ? (
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                <BadgeCheck className="h-4 w-4" /> Verified
              </span>
            ) : (
              <Link href={`/verify-account?identifier=${encodeURIComponent(user.email)}`} className="underline">
                Verify Account Now
              </Link>
            )}
            • Profile Completion: {user.profile?.completion_percentage ?? 50}%
          </p>
        </div>
        <Link href="/classifieds/post" className="rounded-full bg-[#FF6500] px-5 py-2 text-sm font-bold text-white shadow hover:brightness-110">
          + Post Free Ad
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Link key={s.label} href={s.href} className="dealbay-card-hover p-5">
              <div className="flex items-center justify-between text-[#0879E8]">
                <Icon className="h-5 w-5" />
                <span className="text-2xl font-extrabold text-[#07165B]">{s.value}</span>
              </div>
              <p className="mt-2 text-sm font-semibold text-slate-700">{s.label}</p>
            </Link>
          );
        })}
      </div>

      <div className="dealbay-card p-6">
        <h2 className="text-lg font-bold text-[#07165B]">Multi-Role Workspace</h2>
        <p className="mt-1 text-sm text-slate-600">
          Need to post classified ads, quote B2B buyers, hire candidates, or teach courses? Activate additional roles
          under your single DealBay account.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/dashboard/profile" className="dealbay-btn-primary">Manage Roles &amp; Profile</Link>
          <Link href="/dashboard/messages" className="dealbay-btn-secondary">Open Messages</Link>
        </div>
      </div>
    </div>
  );
}
