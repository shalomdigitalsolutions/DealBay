"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export default function ServiceCategoriesPage() {
  const { data } = useQuery({
    queryKey: ["service-categories"],
    queryFn: () => api.get<{ id: number; name: string; slug: string }[]>("/services/categories/", { skipAuth: true }),
  });

  return (
    <div className="dealbay-container py-10">
      <h1 className="text-2xl font-extrabold text-[#123B63]">Local Service Categories</h1>
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data?.map((c) => (
          <Link key={c.id} href={`/services?category=${c.slug}`} className="dealbay-card-hover p-5">
            <h2 className="font-bold text-[#123B63]">{c.name}</h2>
            <p className="mt-1 text-xs text-[#1769AA]">Explore verified providers →</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
