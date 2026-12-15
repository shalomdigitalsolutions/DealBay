import React from "react";
import { HomepageClient } from "@/components/home/HomepageClient";
import { getStaticHomepageData } from "@/data/demo/homepage";
import { USE_STATIC_DATA } from "@/lib/config";

async function fetchInitialHomepage() {
  if (USE_STATIC_DATA) {
    return getStaticHomepageData();
  }
  const base = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000/api/v1";
  try {
    const res = await fetch(`${base}/homepage/`, { cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export default async function HomePage() {
  const initialData = await fetchInitialHomepage();
  return <HomepageClient initialData={initialData} />;
}
