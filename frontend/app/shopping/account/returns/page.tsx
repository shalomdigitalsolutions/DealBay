"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { formatINR } from "@/lib/utilities";
import { StatusBadge } from "@/components/common/StatusBadge";

export default function ShoppingReturnsPage() {
  const { data } = useQuery({
    queryKey: ["shopping-account-returns"],
    queryFn: () => api.get<{ results: { id: number; order_number: string; total_amount: string; status: string; notes: string; created_at: string }[] }>("/shopping/orders/"),
  });

  const returnOrders = (data?.results || []).filter((o) =>
    ["return_requested", "refunded", "cancelled"].includes(o.status)
  );

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold text-[#123B63]">My Returns, Cancellations &amp; Refunds</h1>
      {returnOrders.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No active returns or cancelled orders.
        </div>
      ) : (
        returnOrders.map((o) => (
          <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <p className="font-bold text-[#123B63]">{o.order_number} • {formatINR(o.total_amount)}</p>
              <p className="text-xs text-slate-600">{o.notes || "Processed via DealBay Shopping"}</p>
            </div>
            <StatusBadge status={o.status} />
          </div>
        ))
      )}
    </div>
  );
}
