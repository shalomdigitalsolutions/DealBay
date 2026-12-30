import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Classifieds Marketplace — Buy & Sell New & Used Near You",
  description:
    "Browse verified local classified advertisements on DealBay India. Buy and sell mobiles, electronics, cars, bikes, furniture, property, jobs and more — post free ads with zero commission.",
  openGraph: {
    title: "DealBay Classifieds Marketplace — Buy & Sell Near You",
    description:
      "Post free classified ads and browse verified local deals across Hyderabad, Bengaluru, Chennai, Mumbai, Pune, Delhi & pan-India.",
  },
};

export default function ClassifiedsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
