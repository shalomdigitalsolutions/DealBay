"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { formatINR } from "@/lib/utilities";
import { StatusBadge } from "@/components/common/StatusBadge";

interface Enquiry {
  id: number;
  buyer_name: string;
  company_name: string;
  subject: string;
  message: string;
  status: string;
  supplier_reply: string;
}

interface RFQ {
  id: number;
  buyer_name: string;
  listing_title: string;
  company_name: string;
  quantity: number;
  delivery_city: string;
  requirements: string;
  status: string;
  quotations: { id: number; supplier_name: string; unit_price: string; total_price: string; delivery_timeline: string }[];
}

export default function DashboardEnquiriesPage() {
  const [unitPrice, setUnitPrice] = useState<Record<number, string>>({});
  const [msg, setMsg] = useState("");

  const { data: enquiries } = useQuery({
    queryKey: ["my-b2b-enquiries"],
    queryFn: () => api.get<{ results: Enquiry[] }>("/b2b/enquiries/"),
  });

  const { data: rfqs, refetch } = useQuery({
    queryKey: ["my-b2b-rfqs"],
    queryFn: () => api.get<{ results: RFQ[] }>("/b2b/quotations/requests/"),
  });

  const sendQuote = async (rfqId: number) => {
    try {
      await api.post("/b2b/quotations/", {
        request_id: rfqId,
        unit_price: unitPrice[rfqId] || "150",
        delivery_timeline: "5-7 business days",
      });
      setMsg("Quotation submitted to buyer.");
      refetch();
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : "Failed to submit quotation.");
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#123B63]">B2B Enquiries &amp; Quotations</h1>
      {msg && <div className="rounded-xl bg-blue-50 p-3 text-sm text-[#123B63]">{msg}</div>}

      <div className="dealbay-card space-y-4 p-6">
        <h2 className="text-lg font-bold text-[#123B63]">Quotation Requests (RFQs)</h2>
        {rfqs?.results?.length ? (
          rfqs.results.map((r) => (
            <div key={r.id} className="rounded-xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-slate-900">{r.listing_title}</h3>
                  <p className="text-xs text-slate-500">
                    Buyer: {r.buyer_name} • Supplier: {r.company_name} • Qty: {r.quantity} • {r.delivery_city}
                  </p>
                </div>
                <StatusBadge status={r.status} />
              </div>
              <p className="mt-2 text-sm text-slate-600">{r.requirements}</p>
              {r.quotations?.map((q) => (
                <p key={q.id} className="mt-2 rounded-lg bg-[#EAF3FC] p-2 text-xs font-semibold text-[#123B63]">
                  Quote from {q.supplier_name}: {formatINR(q.unit_price)}/unit • Total {formatINR(q.total_price)} ({q.delivery_timeline})
                </p>
              ))}
              <div className="mt-3 flex gap-2">
                <input
                  type="number"
                  value={unitPrice[r.id] || ""}
                  onChange={(e) => setUnitPrice((p) => ({ ...p, [r.id]: e.target.value }))}
                  placeholder="Supplier Unit Price (₹)"
                  className="dealbay-input max-w-xs"
                />
                <button onClick={() => sendQuote(r.id)} className="dealbay-btn-secondary px-4 text-xs">
                  Submit Supplier Quote
                </button>
              </div>
            </div>
          ))
        ) : (
          <p className="text-sm text-slate-500">No quotation requests yet.</p>
        )}
      </div>

      <div className="dealbay-card space-y-3 p-6">
        <h2 className="text-lg font-bold text-[#123B63]">Direct Business Enquiries</h2>
        {enquiries?.results?.length ? (
          enquiries.results.map((e) => (
            <div key={e.id} className="rounded-xl border border-slate-200 p-4 text-sm">
              <div className="flex items-center justify-between">
                <strong>{e.subject}</strong>
                <StatusBadge status={e.status} />
              </div>
              <p className="text-xs text-slate-500">
                {e.buyer_name} → {e.company_name}
              </p>
              <p className="mt-1 text-slate-700">{e.message}</p>
            </div>
          ))
        ) : (
          <p className="text-sm text-slate-500">No enquiries yet.</p>
        )}
      </div>
    </div>
  );
}
