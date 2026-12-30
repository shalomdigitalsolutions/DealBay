import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: "http", hostname: "127.0.0.1", port: "8000" },
      { protocol: "http", hostname: "127.0.0.1", port: "8001" },
      { protocol: "http", hostname: "localhost", port: "8000" },
      { protocol: "https", hostname: "res.cloudinary.com" },
    ],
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
