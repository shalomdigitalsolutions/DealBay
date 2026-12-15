"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatINR } from "@/lib/utilities";
import { StatusBadge } from "@/components/common/StatusBadge";
import { SellerWorkspaceShell } from "@/modules/shopping/components/SellerWorkspaceShell";

interface SellerOrder {
  id: number;
  order_number: string;
  total_amount: string;
  status: string;
  payment_status: string;
  shipping_address_snapshot: { full_name?: string; city?: string; pincode?: string };
  created_at: string;
  items: { id: number; title_snapshot: string; quantity: number; line_total: string }[];
}

export default function SellerOrdersPage() {
  const { user } = useAuth();
  const [msg, setMsg] = useState("");

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["shopping-seller-orders", user?.id],
    queryFn: () => api.get<{ results: SellerOrder[] }>("/shopping/seller/orders/"),
    enabled: Boolean(user),
  });

  const updateOrderStatus = async (id: number, statusVal: string) => {
    await api.post(`/shopping/seller/orders/${id}/status/`, { status: statusVal });
    setMsg(`Order #${id} marked as ${statusVal}.`);
    refetch();
  };

  return (
    <SellerWorkspaceShell
      title="Seller Order Fulfillment"
      subtitle="Confirm, pack, ship, and mark customer orders delivered."
    >
      {msg && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      {isLoading ? (
        <p className="text-sm text-slate-500">Loading store orders...</p>
      ) : !data?.results?.length ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No customer orders received yet.
        </div>
      ) : (
        <div className="space-y-4">
          {data.results.map((o) => (
            <div key={o.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-extrabold text-[#123B63]">{o.order_number}</span>
                  <span className="ml-3 text-sm font-bold text-slate-900">{formatINR(o.total_amount)}</span>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Ship to: {o.shipping_address_snapshot?.full_name} • {o.shipping_address_snapshot?.city} (
                    {o.shipping_address_snapshot?.pincode})
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={o.payment_status} />
                  <StatusBadge status={o.status} />
                </div>
              </div>

              <div className="mt-3 space-y-1 text-xs text-slate-700 sm:text-sm">
                {o.items.map((it) => (
                  <p key={it.id}>
                    {it.title_snapshot} × {it.quantity} — {formatINR(it.line_total)}
                  </p>
                ))}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 sm:flex sm:flex-wrap">
                {["confirmed", "packed", "shipped", "delivered"].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateOrderStatus(o.id, st)}
                    className={
                      o.status === st
                        ? "dealbay-btn-primary px-3 py-2 text-xs capitalize"
                        : "dealbay-btn-secondary px-3 py-2 text-xs capitalize"
                    }
                  >
                    Mark {st}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </SellerWorkspaceShell>
  );
}
