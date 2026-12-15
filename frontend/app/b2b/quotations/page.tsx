"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatINR } from "@/lib/utilities";
import { StatusBadge } from "@/components/common/StatusBadge";

interface RFQ {
  id: number;
  listing_title: string;
  company_name: string;
  quantity: number;
  delivery_city: string;
  requirements: string;
  status: string;
  quotations: { id: number; supplier_name: string; unit_price: string; total_price: string; delivery_timeline: string }[];
}

export default function B2BQuotationsPage() {
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: ["b2b-rfqs", user?.id],
    queryFn: () => api.get<{ results: RFQ[] }>("/b2b/quotations/requests/"),
    enabled: Boolean(user),
  });

  return (
    <div className="dealbay-container py-10">
      <h1 className="text-2xl font-extrabold text-[#123B63]">B2B Quotation Requests &amp; Comparisons</h1>
      <div className="mt-6 space-y-4">
        {data?.results?.length ? (
          data.results.map((rfq) => (
            <div key={rfq.id} className="dealbay-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-bold text-slate-900">{rfq.listing_title}</h2>
                  <p className="text-xs text-slate-500">
                    {rfq.company_name} • Qty: {rfq.quantity} • Delivery: {rfq.delivery_city}
                  </p>
                </div>
                <StatusBadge status={rfq.status} />
              </div>
              <p className="mt-2 text-sm text-slate-600">{rfq.requirements}</p>
              {rfq.quotations?.length > 0 && (
                <div className="mt-4 space-y-2 rounded-xl bg-[#F7F9FC] p-4">
                  <p className="text-xs font-bold uppercase text-[#1769AA]">Supplier Quotations</p>
                  {rfq.quotations.map((q) => (
                    <div key={q.id} className="flex flex-wrap items-center justify-between text-sm">
                      <span className="font-semibold">{q.supplier_name}</span>
                      <span>
                        {formatINR(q.unit_price)}/unit • Total <strong>{formatINR(q.total_price)}</strong> ({q.delivery_timeline})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        ) : (
          <div className="dealbay-card p-8 text-center text-sm text-slate-500">
            No quotation requests yet. Request a quote from any B2B wholesale listing.
          </div>
        )}
      </div>
    </div>
  );
}
