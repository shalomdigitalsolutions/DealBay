import React from "react";
import { HomepageClient } from "@/components/home/HomepageClient";
import { getStaticHomepageData } from "@/data/demo/homepage";
import { USE_STATIC_DATA } from "@/lib/config";

async function fetchInitialHomepage() {
  const staticData = getStaticHomepageData();
  if (USE_STATIC_DATA) {
    return staticData;
  }
  const base =
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    (process.env.NODE_ENV === "production" ? "https://api.dealbay.in/api/v1" : "http://127.0.0.1:3001/api/v1");
  try {
    const res = await fetch(`${base}/homepage/`, { cache: "no-store" });
    if (!res.ok) return staticData;
    const json = await res.json();
    if (!json || (!json.popular_categories?.length && !json.trending_products?.length)) {
      return staticData;
    }
    return json;
  } catch {
    return staticData;
  }
}

export default async function HomePage() {
  const initialData = await fetchInitialHomepage();
  return <HomepageClient initialData={initialData} />;
}
