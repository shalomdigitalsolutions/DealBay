import React from "react";
import { getStaticShoppingHomeData } from "@/data/demo/homepage";
import { USE_STATIC_DATA } from "@/lib/config";
import { ShoppingHomepageClient } from "@/modules/shopping/ShoppingHomepageClient";

async function fetchShoppingHome() {
  if (USE_STATIC_DATA) {
    return getStaticShoppingHomeData();
  }
  const base = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000/api/v1";
  try {
    const res = await fetch(`${base}/shopping/home/`, { cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export default async function ShoppingPage() {
  const initialData = await fetchShoppingHome();
  return <ShoppingHomepageClient initialData={initialData} />;
}
