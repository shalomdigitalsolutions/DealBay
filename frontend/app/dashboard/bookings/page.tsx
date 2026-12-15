"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { formatINR } from "@/lib/utilities";
import { StatusBadge } from "@/components/common/StatusBadge";

interface Booking {
  id: number;
  booking_number: string;
  service_title: string;
  provider_name: string;
  customer_name: string;
  booking_date: string;
  time_slot: string;
  service_address: string;
  quoted_price: string;
  status: string;
}

export default function DashboardBookingsPage() {
  const [role, setRole] = useState<"customer" | "provider">("customer");
  const [msg, setMsg] = useState("");

  const { data, refetch } = useQuery({
    queryKey: ["my-bookings", role],
    queryFn: () => api.get<{ results: Booking[] }>(`/services/bookings/?role=${role}`),
  });

  const handleAction = async (id: number, action: string) => {
    await api.post(`/services/bookings/${id}/action/`, { action });
    setMsg(`Booking updated (${action}).`);
    refetch();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-[#123B63]">Service Bookings</h1>
        <div className="flex gap-2">
          <button onClick={() => setRole("customer")} className={role === "customer" ? "dealbay-btn-primary" : "dealbay-btn-secondary"}>
            My Bookings
          </button>
          <button onClick={() => setRole("provider")} className={role === "provider" ? "dealbay-btn-primary" : "dealbay-btn-secondary"}>
            Provider Schedule
          </button>
        </div>
      </div>

      {msg && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      <div className="space-y-3">
        {data?.results?.length ? (
          data.results.map((b) => (
            <div key={b.id} className="dealbay-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-bold text-slate-900">{b.service_title}</h2>
                  <p className="text-xs text-slate-500">
                    {b.booking_number} • {b.booking_date} ({b.time_slot}) • {formatINR(b.quoted_price)}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {role === "provider" ? `Customer: ${b.customer_name}` : `Provider: ${b.provider_name}`} • {b.service_address}
                  </p>
                </div>
                <StatusBadge status={b.status} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {role === "customer" && !["completed", "cancelled"].includes(b.status) && (
                  <button onClick={() => handleAction(b.id, "cancel")} className="rounded-lg border border-red-200 px-3 py-1 text-xs text-red-600">
                    Cancel Booking
                  </button>
                )}
                {role === "provider" && b.status === "requested" && (
                  <>
                    <button onClick={() => handleAction(b.id, "accept")} className="dealbay-btn-primary px-3 py-1 text-xs">Accept</button>
                    <button onClick={() => handleAction(b.id, "reject")} className="rounded-lg border border-red-200 px-3 py-1 text-xs text-red-600">Reject</button>
                  </>
                )}
                {role === "provider" && b.status === "accepted" && (
                  <button onClick={() => handleAction(b.id, "complete")} className="dealbay-btn-primary px-3 py-1 text-xs">Mark Completed</button>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="dealbay-card p-8 text-center text-sm text-slate-500">No bookings found.</div>
        )}
      </div>
    </div>
  );
}
