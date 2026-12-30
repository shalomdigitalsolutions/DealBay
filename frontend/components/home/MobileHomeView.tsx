"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MobileClassifiedsView } from "@/components/classifieds/MobileClassifiedsView";
import { DEMO_CLASSIFIED_ADS } from "@/data/demo/classifieds";
import { api } from "@/lib/api";
import { useSelectedCity } from "@/lib/location";
import type { Advertisement, ClassifiedAd } from "@/types/dealbay";

export function MobileHomeView({
  ads,
}: {
  ads: (Omit<Advertisement, "module"> & { module?: string })[];
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [selectedCity, setSelectedCity] = useSelectedCity();

  const cityFilter = selectedCity && selectedCity !== "All India" ? selectedCity : "";
  const apiPath = cityFilter
    ? `/classifieds/ads/?location=${encodeURIComponent(cityFilter)}`
    : "/classifieds/ads/";

  const { data: classifiedsRes, isLoading } = useQuery({
    queryKey: ["mobile-home-classifieds", cityFilter],
    queryFn: () =>
      api.get<{ results: ClassifiedAd[]; count: number }>(apiPath, { skipAuth: true }),
    placeholderData: (prev) =>
      prev ?? { results: DEMO_CLASSIFIED_ADS, count: DEMO_CLASSIFIED_ADS.length },
  });

  const { data: savedData } = useQuery({
    queryKey: ["classified-saved"],
    queryFn: () => api.get<{ saved_ids: number[] }>("/classifieds/saved/"),
  });

  const handleToggleSave = async (adId: number) => {
    try {
      const res = await api.post<{ saved: boolean; saved_ids: number[] }>(
        "/classifieds/saved/",
        { ad_id: adId }
      );
      queryClient.setQueryData(["classified-saved"], { saved_ids: res.saved_ids });
    } catch {
      router.push("/login?next=/");
    }
  };

  const firstBanner = ads && ads.length > 0 ? ads[0] : null;

  return (
    <MobileClassifiedsView
      ads={classifiedsRes?.results || []}
      isLoading={isLoading}
      savedIds={savedData?.saved_ids || []}
      selectedCategory="all"
      selectedCity={selectedCity}
      bannerBadge={firstBanner?.badge_text || "DealBay"}
      bannerTitle={firstBanner?.title || "Sell Old Items Fast — Post Free Ads"}
      bannerImage={firstBanner?.image_url || "/images/banners/hero-slide-1.jpg"}
      bannerHref={firstBanner?.target_url || "/classifieds/post"}
      bannerCta={firstBanner?.cta_label || "Post Free Ad"}
      onClearFilters={() => setSelectedCity("All India")}
      onToggleSave={handleToggleSave}
    />
  );
}
