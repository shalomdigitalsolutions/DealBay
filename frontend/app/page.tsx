import React from "react";
import { HomepageClient } from "@/components/home/HomepageClient";

async function fetchInitialHomepage() {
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
