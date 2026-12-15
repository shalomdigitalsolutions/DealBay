"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { formatINR } from "@/lib/utilities";
import { StatusBadge } from "@/components/common/StatusBadge";

interface OrderRecord {
  id: number;
  order_number: string;
  total_amount: string;
  status: string;
  payment_status: string;
  created_at: string;
  items: { id: number; title_snapshot: string; quantity: number; line_total: string }[];
  shipment?: { courier_name: string; tracking_number: string; status: string };
}

export default function DashboardOrdersPage() {
  const [tab, setTab] = useState<"buyer" | "seller">("buyer");
  const [msg, setMsg] = useState("");

  const { data: myOrders, refetch: refetchBuyer } = useQuery({
    queryKey: ["my-orders"],
    queryFn: () => api.get<{ results: OrderRecord[] }>("/shopping/orders/"),
  });

  const { data: sellerOrders, refetch: refetchSeller } = useQuery({
    queryKey: ["seller-orders"],
    queryFn: () => api.get<{ results: OrderRecord[] }>("/shopping/seller/orders/"),
  });

  const cancelOrder = async (id: number) => {
    await api.post(`/shopping/orders/${id}/cancel/`);
    setMsg("Order cancelled.");
    refetchBuyer();
  };

  const updateFulfillment = async (id: number, statusVal: string) => {
    await api.post(`/shopping/seller/orders/${id}/status/`, { status: statusVal });
    setMsg(`Order updated to ${statusVal}.`);
    refetchSeller();
  };

  const list = tab === "buyer" ? myOrders?.results || [] : sellerOrders?.results || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-[#123B63]">Shopping Orders</h1>
        <div className="flex gap-2">
          <button onClick={() => setTab("buyer")} className={tab === "buyer" ? "dealbay-btn-primary" : "dealbay-btn-secondary"}>
            My Purchases
          </button>
          <button onClick={() => setTab("seller")} className={tab === "seller" ? "dealbay-btn-primary" : "dealbay-btn-secondary"}>
            Seller Orders
          </button>
        </div>
      </div>

      {msg && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      <div className="space-y-4">
        {list.length === 0 ? (
          <div className="dealbay-card p-8 text-center text-sm text-slate-500">No orders found in this view.</div>
        ) : (
          list.map((o) => (
            <div key={o.id} className="dealbay-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-[#123B63]">{o.order_number}</span>
                  <span className="ml-3 text-sm font-bold text-slate-900">{formatINR(o.total_amount)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={o.payment_status} />
                  <StatusBadge status={o.status} />
                </div>
              </div>
              <div className="mt-3 space-y-1 text-sm text-slate-700">
                {o.items.map((it) => (
                  <p key={it.id}>
                    {it.title_snapshot} × {it.quantity} — {formatINR(it.line_total)}
                  </p>
                ))}
              </div>
              {o.shipment && (
                <p className="mt-2 text-xs text-slate-500">
                  Shipment: {o.shipment.courier_name} • Tracking: {o.shipment.tracking_number}
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {tab === "buyer" && ["pending_payment", "confirmed", "packed"].includes(o.status) && (
                  <button onClick={() => cancelOrder(o.id)} className="rounded-lg border border-red-200 px-3 py-1 text-xs font-semibold text-red-600 hover:bg-red-50">
                    Cancel Order
                  </button>
                )}
                {tab === "seller" && (
                  <>
                    <button onClick={() => updateFulfillment(o.id, "packed")} className="dealbay-btn-secondary px-3 py-1 text-xs">Mark Packed</button>
                    <button onClick={() => updateFulfillment(o.id, "shipped")} className="dealbay-btn-secondary px-3 py-1 text-xs">Mark Shipped</button>
                    <button onClick={() => updateFulfillment(o.id, "delivered")} className="dealbay-btn-primary px-3 py-1 text-xs">Mark Delivered</button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
