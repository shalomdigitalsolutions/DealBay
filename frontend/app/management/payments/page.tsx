"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { formatINR } from "@/lib/utilities";
import { StatusBadge } from "@/components/common/StatusBadge";

interface PaymentRec {
  id: number;
  order_reference: string;
  module: string;
  amount: string;
  razorpay_order_id: string;
  status: string;
  created_at: string;
}

interface RefundRec {
  id: number;
  payment: number;
  amount: string;
  reason: string;
  status: string;
}

export default function ManagementPaymentsPage() {
  const { data: payments } = useQuery({
    queryKey: ["admin-payments"],
    queryFn: () => api.get<{ results: PaymentRec[] }>("/payments/"),
  });

  const { data: refunds, refetch: refetchRefunds } = useQuery({
    queryKey: ["admin-refunds"],
    queryFn: () => api.get<{ results: RefundRec[] }>("/payments/refunds/"),
  });

  const processRefund = async (id: number, action: "approve" | "reject") => {
    await api.post(`/payments/refunds/${id}/process/`, { action });
    refetchRefunds();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#123B63]">Payments &amp; Refunds</h1>

      {refunds && refunds.results.length > 0 && (
        <div className="dealbay-card space-y-3 p-6">
          <h2 className="text-lg font-bold text-[#123B63]">Refund Requests</h2>
          {refunds.results.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-4 text-sm">
              <div>
                <strong>{formatINR(r.amount)}</strong> — {r.reason}
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={r.status} />
                {r.status === "requested" && (
                  <>
                    <button onClick={() => processRefund(r.id, "approve")} className="dealbay-btn-primary px-3 py-1 text-xs">Approve</button>
                    <button onClick={() => processRefund(r.id, "reject")} className="rounded-lg border border-red-200 px-3 py-1 text-xs text-red-600">Reject</button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="dealbay-card space-y-3 p-6">
        <h2 className="text-lg font-bold text-[#123B63]">Transaction Ledger</h2>
        {payments?.results?.length ? (
          payments.results.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-4 text-sm">
              <div>
                <p className="font-bold text-slate-900">{p.order_reference} ({p.module})</p>
                <p className="text-xs text-slate-500">Razorpay Order: {p.razorpay_order_id}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-extrabold text-[#123B63]">{formatINR(p.amount)}</span>
                <StatusBadge status={p.status} />
              </div>
            </div>
          ))
        ) : (
          <p className="text-sm text-slate-500">No payment transactions recorded yet.</p>
        )}
      </div>
    </div>
  );
}
