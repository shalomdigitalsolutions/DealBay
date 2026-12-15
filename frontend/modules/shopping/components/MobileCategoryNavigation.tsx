"use client";

import React from "react";
import { MobileCategoryItem } from "@/modules/shopping/components/MobileCategoryItem";
import type { ShoppingCategory } from "@/types/dealbay";

const SHORT_LABELS: Record<string, string> = {
  mobiles: "Mobiles",
  electronics: "Electronics",
  laptops: "Laptops",
  fashion: "Fashion",
  "mens-clothing": "Men's Wear",
  "womens-clothing": "Women's Wear",
  sarees: "Sarees",
  footwear: "Footwear",
  "home-kitchen": "Home & Kitchen",
  grocery: "Grocery",
  beauty: "Beauty",
  furniture: "Furniture",
  sports: "Sports",
  books: "Books",
};

export function MobileCategoryNavigation({ categories }: { categories: ShoppingCategory[] }) {
  const hasAppliances = categories.some((c) => c.slug === "appliances");

  return (
    <section aria-label="Shopping categories" className="border-b border-slate-200/80 bg-white md:hidden">
      <div className="no-scrollbar flex snap-x snap-proximity items-start gap-2 overflow-x-auto px-3 py-2.5">
        <MobileCategoryItem label="All Categories" href="/shopping/categories" isAllOption />

        {categories.map((cat) => (
          <MobileCategoryItem
            key={cat.id}
            label={SHORT_LABELS[cat.slug] || cat.name}
            href={`/shopping/products?category=${cat.slug}`}
            imageSrc={cat.image_url}
          />
        ))}

        {!hasAppliances && (
          <MobileCategoryItem
            label="Appliances"
            href="/shopping/products?category=home-kitchen&search=Kettle"
            imageSrc="/images/shopping/products/suryabrew-electric-kettle.jpg"
          />
        )}
      </div>
    </section>
  );
}
