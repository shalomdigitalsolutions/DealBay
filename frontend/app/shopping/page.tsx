import React from "react";
import { getStaticShoppingHomeData } from "@/data/demo/homepage";
import { USE_STATIC_DATA } from "@/lib/config";
import { ShoppingHomepageClient } from "@/modules/shopping/ShoppingHomepageClient";

async function fetchShoppingHome() {
  const staticData = getStaticShoppingHomeData();
  if (USE_STATIC_DATA) {
    return staticData;
  }
  const base = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000/api/v1";
  try {
    const res = await fetch(`${base}/shopping/home/`, { cache: "no-store" });
    if (!res.ok) return staticData;
    const json = await res.json();
    if (!json || (!json.categories?.length && !json.deals_of_the_day?.length)) {
      return staticData;
    }
    return json;
  } catch {
    return staticData;
  }
}

export default async function ShoppingPage() {
  const initialData = await fetchShoppingHome();
  return <ShoppingHomepageClient initialData={initialData} />;
}
