import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.NODE_ENV === "production" ? "https://www.dealbay.in" : "http://localhost:3000");
  const routes = [
    "",
    "/explore",
    "/classifieds",
    "/classifieds/post",
    "/b2b",
    "/jobs",
    "/matrimony",
    "/services",
    "/education",
    "/about",
    "/contact",
    "/help",
    "/privacy-policy",
    "/terms",
  ];
  return routes.map((route) => ({
    url: `${siteUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "daily",
    priority: route === "" ? 1 : 0.8,
  }));
}
