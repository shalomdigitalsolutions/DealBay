"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Package, Truck } from "lucide-react";
import { api } from "@/lib/api";
import { formatINR, resolveMediaUrl } from "@/lib/utilities";
import { StatusBadge } from "@/components/common/StatusBadge";

interface OrderRecord {
  id: number;
  order_number: string;
  subtotal: string;
  discount_amount: string;
  shipping_fee: string;
  total_amount: string;
  delivery_method: string;
  coupon_code: string;
  status: string;
  payment_status: string;
  shipping_address_snapshot: { full_name?: string; address_line1?: string; city?: string; state?: string; pincode?: string };
  created_at: string;
  items: {
    id: number;
    product_slug: string;
    product_image: string;
    title_snapshot: string;
    selected_variant: string;
    quantity: number;
    line_total: string;
  }[];
  shipment?: { courier_name: string; tracking_number: string; status: string };
}

const TRACK_STEPS = ["confirmed", "packed", "shipped", "delivered"];

export default function ShoppingAccountOrdersPage() {
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["shopping-account-orders"],
    queryFn: () => api.get<{ results: OrderRecord[] }>("/shopping/orders/"),
  });

  const handleAction = async (id: number, action: "cancel" | "return") => {
    setMsg("");
    setErr("");
    try {
      const body = action === "return" ? { reason: window.prompt("Reason for return:") || "Customer return" } : {};
      await api.post(`/shopping/orders/${id}/${action}/`, body);
      setMsg(action === "cancel" ? "Order cancelled successfully." : "Return request submitted.");
      refetch();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Action failed.");
    }
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold text-[#123B63]">My Shopping Orders &amp; Tracking</h1>
      {msg && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}
      {err && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</div>}

      {isLoading ? (
        <p className="text-sm text-slate-500">Loading your orders...</p>
      ) : !data?.results?.length ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <Package className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-2 font-bold text-[#123B63]">No shopping orders yet</p>
          <Link href="/shopping/products" className="dealbay-btn-primary mt-4">Start Shopping</Link>
        </div>
      ) : (
        <div className="space-y-4">
          {data.results.map((o) => {
            const currentStepIdx = TRACK_STEPS.indexOf(o.status);
            return (
              <div key={o.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-sm font-extrabold text-[#123B63] sm:text-base">{o.order_number}</span>
                    <span className="ml-2 text-xs text-slate-500 sm:ml-3">{new Date(o.created_at).toLocaleDateString()}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <StatusBadge status={o.payment_status} />
                    <StatusBadge status={o.status} />
                    <span className="ml-1 text-sm font-extrabold text-[#123B63] sm:ml-2 sm:text-base">{formatINR(o.total_amount)}</span>
                  </div>
                </div>

                {/* Shipment Progress Bar */}
                {currentStepIdx >= 0 && (
                  <div className="mt-4 grid grid-cols-4 gap-1 rounded-xl bg-[#F5F7FA] p-2 text-center text-[9px] font-bold sm:gap-2 sm:p-3 sm:text-[11px]">
                    {TRACK_STEPS.map((st, idx) => (
                      <div key={st} className={idx <= currentStepIdx ? "text-emerald-700" : "text-slate-400"}>
                        <div className={`mx-auto mb-1 h-2 w-full rounded-full ${idx <= currentStepIdx ? "bg-emerald-600" : "bg-slate-200"}`} />
                        {st.toUpperCase()}
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-4 space-y-2.5">
                  {o.items.map((it) => (
                    <div key={it.id} className="flex items-center justify-between gap-3 text-sm">
                      <div className="flex items-center gap-3">
                        <img
                          src={resolveMediaUrl(it.product_image, "/images/shopping/promotional/fallback-product.jpg")}
                          alt={it.title_snapshot}
                          onError={(e) => {
                            e.currentTarget.src = "/images/shopping/promotional/fallback-product.jpg";
                          }}
                          className="h-12 w-12 rounded-lg bg-slate-50 object-cover"
                        />
                        <div>
                          <Link href={`/shopping/product/${it.product_slug}`} className="font-bold text-slate-900 hover:text-[#1769AA]">
                            {it.title_snapshot}
                          </Link>
                          <p className="text-xs text-slate-500">
                            Qty: {it.quantity} {it.selected_variant ? `• ${it.selected_variant}` : ""}
                          </p>
                        </div>
                      </div>
                      <span className="font-bold text-slate-900">{formatINR(it.line_total)}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <div>
                    {o.shipment && (
                      <span className="inline-flex items-center gap-1">
                        <Truck className="h-3.5 w-3.5 text-[#1769AA]" /> {o.shipment.courier_name} • Tracking:{" "}
                        <strong>{o.shipment.tracking_number}</strong>
                      </span>
                    )}
                    {o.shipping_address_snapshot?.city && (
                      <span className="ml-3">
                        Delivering to {o.shipping_address_snapshot.city} ({o.shipping_address_snapshot.pincode})
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {["pending_payment", "confirmed", "packed"].includes(o.status) && (
                      <button
                        type="button"
                        onClick={() => handleAction(o.id, "cancel")}
                        className="rounded-lg border border-red-200 px-3 py-1 font-semibold text-red-600 hover:bg-red-50"
                      >
                        Cancel Order
                      </button>
                    )}
                    {o.status === "delivered" && (
                      <button
                        type="button"
                        onClick={() => handleAction(o.id, "return")}
                        className="dealbay-btn-secondary px-3 py-1 text-xs"
                      >
                        Request Return
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
