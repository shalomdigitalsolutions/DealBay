"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export default function ManagementSettingsPage() {
  const { data } = useQuery({
    queryKey: ["admin-analytics-summary"],
    queryFn: () =>
      api.get<{
        modules: { module: string; label: string; published_listings: number; activity_count: number; activity_label: string }[];
      }>("/analytics/summary/"),
  });

  return (
    <div className="space-y-6">
      <div className="dealbay-card p-6">
        <h1 className="text-2xl font-bold text-[#123B63]">Module Analytics &amp; Platform Settings</h1>
        <p className="mt-1 text-sm text-slate-600">Published inventory and engagement metrics across all six DealBay modules.</p>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data?.modules?.map((m) => (
            <div key={m.module} className="rounded-xl border border-slate-200 bg-[#F7F9FC] p-4">
              <p className="text-sm font-bold text-[#123B63]">{m.label}</p>
              <p className="mt-2 text-xs text-slate-600">Published Listings: <strong>{m.published_listings}</strong></p>
              <p className="text-xs text-slate-600">{m.activity_label}: <strong>{m.activity_count}</strong></p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
