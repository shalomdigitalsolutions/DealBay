"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { DEMO_SHOPPING_CATEGORIES } from "@/data/demo/shopping";
import { api } from "@/lib/api";
import { USE_STATIC_DATA } from "@/lib/config";
import { resolveMediaUrl } from "@/lib/utilities";
import type { ShoppingCategory } from "@/types/dealbay";

export default function ShoppingCategoriesPage() {
  const { data: apiCategories, isLoading } = useQuery({
    queryKey: ["shopping-categories"],
    queryFn: () => api.get<ShoppingCategory[]>("/shopping/categories/", { skipAuth: true }),
    enabled: !USE_STATIC_DATA,
    initialData: DEMO_SHOPPING_CATEGORIES,
  });

  const categories =
    USE_STATIC_DATA || !apiCategories || apiCategories.length === 0
      ? DEMO_SHOPPING_CATEGORIES
      : apiCategories;

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-6 sm:px-6 sm:py-8 lg:px-8">
      <h1 className="text-xl font-extrabold text-[#123B63] sm:text-2xl">All Shopping Categories</h1>
      <p className="mt-1 text-xs text-slate-600 sm:text-sm">Select a department to browse verified Indian products.</p>

      {!USE_STATIC_DATA && isLoading && !categories.length ? (
        <p className="mt-6 text-sm text-slate-500">Loading categories...</p>
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-6 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 min-[1440px]:grid-cols-6">
          {categories?.map((cat) => (
            <Link
              key={cat.id}
              href={`/shopping/products?category=${cat.slug}`}
              className="group overflow-hidden rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#1769AA] hover:shadow-md sm:p-4"
            >
              <img
                src={resolveMediaUrl(cat.image_url, "/images/shopping/promotional/fallback-product.jpg")}
                alt={cat.name}
                loading="lazy"
                onError={(e) => {
                  e.currentTarget.src = "/images/shopping/promotional/fallback-product.jpg";
                }}
                className="aspect-[4/3] w-full rounded-xl object-cover"
              />
              <h2 className="mt-2.5 line-clamp-1 text-sm font-bold text-[#123B63] group-hover:text-[#1769AA] sm:mt-3 sm:text-base">
                {cat.name}
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-500 sm:text-xs">
                {cat.product_count ?? 0} verified products →
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
