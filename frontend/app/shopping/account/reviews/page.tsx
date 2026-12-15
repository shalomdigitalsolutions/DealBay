"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export default function ShoppingAccountReviewsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["my-shopping-reviews"],
    queryFn: () =>
      api.get<{ results: { id: number; product_title: string; product_slug: string; rating: number; title: string; comment: string; created_at: string }[] }>(
        "/shopping/reviews/mine/"
      ),
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold text-[#123B63]">My Shopping Reviews</h1>
      {isLoading ? (
        <p className="text-sm text-slate-500">Loading reviews...</p>
      ) : !data?.results?.length ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          You haven&apos;t reviewed any purchased products yet.
        </div>
      ) : (
        data.results.map((r) => (
          <div key={r.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <Link href={`/shopping/product/${r.product_slug}`} className="font-bold text-[#1769AA] hover:underline">
                {r.product_title}
              </Link>
              <span className="rounded bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white">{r.rating} ★</span>
            </div>
            {r.title && <p className="mt-1 text-sm font-semibold text-slate-900">{r.title}</p>}
            <p className="mt-1 text-sm text-slate-600">{r.comment}</p>
          </div>
        ))
      )}
    </div>
  );
}
