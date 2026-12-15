import React, { Suspense } from "react";
import { ShoppingCatalogClient } from "@/modules/shopping/ShoppingCatalogClient";

export default function ShoppingProductsPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-10 text-sm text-slate-500">Loading catalog...</div>}>
      <ShoppingCatalogClient />
    </Suspense>
  );
}
