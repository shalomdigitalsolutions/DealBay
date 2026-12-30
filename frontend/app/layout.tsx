import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/lib/auth";
import { AdminAuthProvider } from "@/lib/adminAuth";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: {
    default: "DealBay — Everything You Need, One Place",
    template: "%s | DealBay India",
  },
  description:
    "India's all-in-one digital marketplace for OLX-style Classifieds (Buy & Sell Used & New), B2B Wholesale, Jobs, Privacy-First Matrimony, Local Services, and Digital Skills Training.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.png", type: "image/png" },
    ],
    apple: "/apple-icon.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col font-sans">
        <Providers>
          <AdminAuthProvider>
            <AppShell>{children}</AppShell>
          </AdminAuthProvider>
        </Providers>
      </body>
    </html>
  );
}
