import { DEMO_B2B_SUPPLIERS } from "./b2b";
import { DEMO_COURSES } from "./education";
import { DEMO_JOBS } from "./jobs";
import { DEMO_MATRIMONY_PROFILES } from "./matrimony";
import { DEMO_SERVICES } from "./services";
import {
  DEMO_COUPONS,
  DEMO_SHOPPING_CATEGORIES,
  DEMO_SHOPPING_PRODUCTS_30,
  DEMO_SHOPPING_SELLERS,
} from "./shopping";

export function getStaticHomepageData() {
  const trendingProducts = [...DEMO_SHOPPING_PRODUCTS_30]
    .sort((a, b) => (b.sold_count ?? 0) - (a.sold_count ?? 0))
    .slice(0, 8);
  return {
    popular_categories: DEMO_SHOPPING_CATEGORIES.slice(0, 8),
    trending_products: trendingProducts.length >= 6 ? trendingProducts : DEMO_SHOPPING_PRODUCTS_30.slice(0, 8),
    featured_businesses: DEMO_B2B_SUPPLIERS.slice(0, 6),
    latest_jobs: DEMO_JOBS.slice(0, 6),
    featured_matrimony: DEMO_MATRIMONY_PROFILES.slice(0, 4),
    popular_services: DEMO_SERVICES.slice(0, 6),
    trending_courses: DEMO_COURSES.slice(0, 6),
    advertisements: [
      {
        id: 901,
        title: "Buy & Sell Pre-Owned Mobiles & Electronics Near You",
        subtitle: "Verified local listings for smartphones, laptops, and audio gear — zero commission.",
        image_url: "/images/shopping/banners/electronics-festival.jpg",
        target_url: "/classifieds?category=electronics",
        cta_label: "Explore Electronics",
        placement: "homepage_banner",
        badge_text: "DealBay Classifieds",
      },
      {
        id: 902,
        title: "Sell Fashion, Furniture & Home Items Fast — Free Ads",
        subtitle: "Reach buyers in Hyderabad, Bengaluru, Chennai, Mumbai & pan-India directly on WhatsApp.",
        image_url: "/images/shopping/banners/indian-handloom.jpg",
        target_url: "/classifieds?category=fashion-accessories",
        cta_label: "Browse Classifieds",
        placement: "homepage_banner",
        badge_text: "Post Free Ads",
      },
    ],
  };
}

export function getStaticShoppingHomeData() {
  const deals = DEMO_SHOPPING_PRODUCTS_30.filter((p) => p.is_deal_of_day).slice(0, 10);
  const bestSellers = DEMO_SHOPPING_PRODUCTS_30.filter((p) => p.is_bestseller).slice(0, 10);
  const electronics = DEMO_SHOPPING_PRODUCTS_30.filter((p) =>
    ["electronics", "mobiles", "laptops"].includes(p.category_slug)
  );
  const fashion = DEMO_SHOPPING_PRODUCTS_30.filter((p) =>
    ["fashion", "mens-clothing", "womens-clothing", "sarees", "footwear"].includes(p.category_slug)
  );
  const homeKitchen = DEMO_SHOPPING_PRODUCTS_30.filter((p) =>
    ["home-kitchen", "furniture", "grocery"].includes(p.category_slug)
  );
  const handloom = DEMO_SHOPPING_PRODUCTS_30.filter((p) => p.is_handloom).slice(0, 6);
  const recent = [...DEMO_SHOPPING_PRODUCTS_30].sort((a, b) => b.id - a.id).slice(0, 10);
  const recommended = [...DEMO_SHOPPING_PRODUCTS_30]
    .sort((a, b) => Number(b.rating_avg || 0) - Number(a.rating_avg || 0))
    .slice(0, 10);

  return {
    categories: DEMO_SHOPPING_CATEGORIES,
    deals_of_the_day: deals,
    best_sellers: bestSellers,
    electronics,
    fashion,
    home_kitchen: homeKitchen,
    handloom_local: handloom,
    featured_sellers: DEMO_SHOPPING_SELLERS,
    recent_products: recent,
    recommended_products: recommended,
    coupons: DEMO_COUPONS.map((c) => ({ code: c.code, description: c.description })),
  };
}
