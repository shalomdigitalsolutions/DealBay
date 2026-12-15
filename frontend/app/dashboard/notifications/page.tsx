"use client";

import React from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { api } from "@/lib/api";

interface Notif {
  id: number;
  category: string;
  title: string;
  message: string;
  link: string;
  is_read: boolean;
  created_at: string;
}

export default function DashboardNotificationsPage() {
  const qc = useQueryClient();
  const { data, refetch } = useQuery({
    queryKey: ["my-notifications"],
    queryFn: () => api.get<{ results: Notif[]; unread_count: number }>("/notifications/"),
  });

  const markAllRead = async () => {
    await api.post("/notifications/read/", {});
    await refetch();
    await qc.invalidateQueries({ queryKey: ["unread-notifications"] });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#123B63]">Notifications</h1>
        <button onClick={markAllRead} className="dealbay-btn-secondary px-4 py-2 text-xs">
          <CheckCheck className="h-4 w-4" /> Mark All Read
        </button>
      </div>

      <div className="space-y-3">
        {data?.results?.length ? (
          data.results.map((n) => (
            <div
              key={n.id}
              className={`dealbay-card flex items-start justify-between gap-4 p-4 ${
                n.is_read ? "opacity-80" : "border-l-4 border-l-[#1769AA]"
              }`}
            >
              <div className="flex items-start gap-3">
                <Bell className="mt-0.5 h-4 w-4 text-[#1769AA]" />
                <div>
                  <h2 className="font-bold text-slate-900">{n.title}</h2>
                  <p className="text-sm text-slate-600">{n.message}</p>
                </div>
              </div>
              {n.link && (
                <Link href={n.link} className="shrink-0 text-xs font-semibold text-[#1769AA] hover:underline">
                  Open →
                </Link>
              )}
            </div>
          ))
        ) : (
          <div className="dealbay-card p-8 text-center text-sm text-slate-500">No notifications yet.</div>
        )}
      </div>
    </div>
  );
}
