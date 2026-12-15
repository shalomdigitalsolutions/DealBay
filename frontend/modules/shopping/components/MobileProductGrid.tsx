"use client";

import React from "react";
import { ProductCard } from "@/modules/shopping/components/ProductCard";
import type { Product } from "@/types/dealbay";

export function MobileProductGrid({ products }: { products: Product[] }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 min-[1440px]:grid-cols-5">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
