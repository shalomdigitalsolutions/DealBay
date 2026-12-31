import type { NextConfig } from "next";

const mediaPatterns: NonNullable<NextConfig["images"]>["remotePatterns"] = [
  { protocol: "https", hostname: "api.dealbay.in" },
  { protocol: "https", hostname: "res.cloudinary.com" },
  ...(process.env.NODE_ENV !== "production"
    ? [
        { protocol: "http" as const, hostname: "127.0.0.1", port: "3001" },
        { protocol: "http" as const, hostname: "localhost", port: "3001" },
      ]
    : []),
];

for (const raw of [process.env.NEXT_PUBLIC_MEDIA_BASE_URL, process.env.NEXT_PUBLIC_API_BASE_URL]) {
  if (!raw) continue;
  try {
    const parsed = new URL(raw);
    const protocol = parsed.protocol.replace(":", "") as "http" | "https";
    if (!mediaPatterns.some((p) => p.hostname === parsed.hostname && p.protocol === protocol)) {
      mediaPatterns.push({
        protocol,
        hostname: parsed.hostname,
        ...(parsed.port ? { port: parsed.port } : {}),
      });
    }
  } catch {
    // Ignore malformed build-time URLs
  }
}

const nextConfig: NextConfig = {
  ...(process.env.NEXT_STANDALONE === "true" ? { output: "standalone" as const } : {}),
  poweredByHeader: false,
  images: {
    unoptimized: true,
    remotePatterns: mediaPatterns,
  },
  async redirects() {
    return [
      { source: "/shopping", destination: "/classifieds", permanent: true },
      { source: "/shopping/products", destination: "/classifieds", permanent: true },
      { source: "/shopping/categories", destination: "/classifieds", permanent: true },
      { source: "/shopping/seller/:path*", destination: "/classifieds/post", permanent: true },
      { source: "/shopping/seller", destination: "/classifieds/post", permanent: true },
      { source: "/shopping/wishlist", destination: "/saved", permanent: true },
      { source: "/shopping/account/:path*", destination: "/dashboard", permanent: true },
      { source: "/shopping/:path*", destination: "/classifieds", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(self)" },
        ],
      },
    ];
  },
};

export default nextConfig;
