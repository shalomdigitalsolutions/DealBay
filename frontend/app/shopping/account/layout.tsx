"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Heart, MapPin, Package, RotateCcw, Star, Store } from "lucide-react";
import { useAuth } from "@/lib/auth";

const ACCOUNT_LINKS = [
  { label: "My Orders & Tracking", href: "/shopping/account/orders", icon: Package },
  { label: "My Wishlist", href: "/shopping/wishlist", icon: Heart },
  { label: "Shopping Addresses", href: "/shopping/account/addresses", icon: MapPin },
  { label: "Returns & Refunds", href: "/shopping/account/returns", icon: RotateCcw },
  { label: "My Product Reviews", href: "/shopping/account/reviews", icon: Star },
  { label: "Seller Central", href: "/shopping/seller/dashboard", icon: Store },
];

export default function ShoppingAccountLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname || "/shopping/account/orders")}`);
    }
  }, [loading, user, pathname, router]);

  if (loading || !user) {
    return <div className="mx-auto max-w-7xl px-4 py-14 text-center text-sm text-slate-500">Loading your shopping account...</div>;
  }

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-5 sm:px-6 sm:py-8 lg:px-8">
      {/* Mobile / Tablet Scrollable Account Tabs */}
      <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto pb-1 lg:hidden">
        {ACCOUNT_LINKS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition ${
                active
                  ? "bg-[#1769AA] text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-32 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="border-b border-slate-100 pb-3">
              <p className="text-xs font-bold uppercase text-[#1769AA]">Shopping Account</p>
              <p className="mt-1 font-extrabold text-[#123B63]">{user.full_name}</p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
            <nav className="mt-3 space-y-1">
              {ACCOUNT_LINKS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                      active ? "bg-[#1769AA] text-white" : "text-slate-700 hover:bg-[#EAF3FC] hover:text-[#1769AA]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </aside>
        <section className="min-w-0 lg:col-span-9">{children}</section>
      </div>
    </div>
  );
}
