"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  ChevronLeft,
  Home,
  LayoutDashboard,
  LayoutGrid,
  LogIn,
  MoreVertical,
  ShoppingCart,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { DealBayLogo } from "@/components/common/DealBayLogo";

export interface DealBayMobileHeaderProps {
  rightAction?: "cart" | "notifications";
  cartCountOverride?: number;
  backHref?: string;
  moduleMenuLinks?: { label: string; href: string }[];
}

export function DealBayMobileHeader({
  rightAction = "notifications",
  cartCountOverride,
  backHref = "/",
  moduleMenuLinks = [],
}: DealBayMobileHeaderProps) {
  const router = useRouter();
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const { data: notifData } = useQuery({
    queryKey: ["unread-notifications", user?.id],
    queryFn: () => api.get<{ unread_count: number }>("/notifications/?unread=1"),
    enabled: Boolean(user),
  });

  const { data: cartData } = useQuery({
    queryKey: ["cart-summary", user?.id],
    queryFn: () => api.get<{ item_count: number }>("/shopping/cart/"),
    enabled: Boolean(user) && rightAction === "cart" && cartCountOverride === undefined,
  });

  const badgeCount =
    rightAction === "cart"
      ? cartCountOverride ?? (user ? cartData?.item_count ?? 0 : 3)
      : user
      ? notifData?.unread_count ?? 0
      : 3;

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(backHref);
    }
  };

  return (
    <div className="relative bg-white md:hidden">
      <div className="flex h-[56px] items-center justify-between px-2.5">
        {/* Left Back Arrow */}
        <button
          type="button"
          onClick={handleBack}
          aria-label="Go back"
          className="flex h-10 w-10 items-center justify-center rounded-full text-[#07165B] transition hover:bg-[#E7F6FF]"
        >
          <ChevronLeft className="h-6 w-6 stroke-[2.5]" />
        </button>

        {/* Centered DealBay Logo */}
        <Link href="/" aria-label="DealBay Home" className="flex items-center justify-center">
          <DealBayLogo showTagline size="sm" />
        </Link>

        {/* Right Cart/Notification + Three-Dot Menu */}
        <div className="flex items-center gap-0.5">
          {rightAction === "cart" ? (
            <Link
              href="/shopping/cart"
              aria-label="Shopping Cart"
              className="relative flex h-9 w-9 items-center justify-center rounded-full text-[#07165B] transition hover:bg-[#E7F6FF]"
            >
              <ShoppingCart className="h-5 w-5 stroke-[2.1]" />
              {badgeCount > 0 && (
                <span className="absolute right-0.5 top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#EF4444] px-1 text-[9.5px] font-extrabold text-white ring-2 ring-white">
                  {badgeCount}
                </span>
              )}
            </Link>
          ) : (
            <Link
              href="/dashboard/notifications"
              aria-label="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-full text-[#07165B] transition hover:bg-[#E7F6FF]"
            >
              <Bell className="h-5 w-5 stroke-[2.1]" />
              {badgeCount > 0 && (
                <span className="absolute right-0.5 top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#EF4444] px-1 text-[9.5px] font-extrabold text-white ring-2 ring-white">
                  {badgeCount}
                </span>
              )}
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="More options"
            aria-expanded={menuOpen}
            className="flex h-9 w-8 items-center justify-center rounded-full text-[#07165B] transition hover:bg-[#E7F6FF]"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <MoreVertical className="h-5 w-5 stroke-[2.2]" />}
          </button>
        </div>
      </div>

      {/* Three-dot dropdown menu */}
      {menuOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
          <div className="absolute right-2.5 top-[54px] z-50 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl">
            <Link
              href="/"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-[#07165B] hover:bg-[#E7F6FF]"
            >
              <Home className="h-4 w-4 text-[#0879E8]" /> DealBay Home
            </Link>
            <Link
              href="/explore"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-[#07165B] hover:bg-[#E7F6FF]"
            >
              <LayoutGrid className="h-4 w-4 text-[#FF6500]" /> All DealBay Services
            </Link>
            {moduleMenuLinks.map((lk) => (
              <Link
                key={lk.href}
                href={lk.href}
                onClick={() => setMenuOpen(false)}
                className="block rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-[#E7F6FF] hover:text-[#07165B]"
              >
                {lk.label}
              </Link>
            ))}
            <div className="my-1 border-t border-slate-100" />
            <Link
              href={user ? "/dashboard" : "/login"}
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-[#0879E8] hover:bg-[#E7F6FF]"
            >
              {user ? <LayoutDashboard className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
              {user ? "My Dashboard" : "Sign In / Register"}
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
