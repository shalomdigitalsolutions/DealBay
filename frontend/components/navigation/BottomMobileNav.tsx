"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, Home, MessageCircle, Plus, User } from "lucide-react";
import { PostAdModal } from "@/components/modals/PostAdModal";

export function DealBayMobileBottomNav() {
  const pathname = usePathname() || "/";
  const [postOpen, setPostOpen] = useState(false);

  const isHome = pathname === "/";
  const isChats = pathname.startsWith("/dashboard/messages");
  const isMyAds = pathname.startsWith("/dashboard/listings");
  const isAccount =
    !isChats &&
    !isMyAds &&
    (pathname.startsWith("/dashboard") ||
      pathname.startsWith("/login") ||
      pathname.startsWith("/register") ||
      pathname.startsWith("/shopping/account"));

  return (
    <>
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200/80 bg-white shadow-bottom-nav md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        <div className="mx-auto grid h-[64px] max-w-md grid-cols-5 items-end px-1 pb-1.5">
          {/* 1. Home */}
          <Link
            href="/"
            className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-bold transition ${
              isHome ? "text-[#FF6500]" : "text-[#07165B] hover:text-[#0879E8]"
            }`}
          >
            <Home className={`h-5 w-5 ${isHome ? "fill-[#FF6500] text-[#FF6500]" : "stroke-[2.1]"}`} />
            <span>Home</span>
          </Link>

          {/* 2. Chats with Red Notification Badge */}
          <Link
            href="/dashboard/messages"
            className={`relative flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-bold transition ${
              isChats ? "text-[#FF6500]" : "text-[#07165B] hover:text-[#0879E8]"
            }`}
          >
            <span className="relative inline-flex">
              <MessageCircle className={`h-5 w-5 ${isChats ? "text-[#FF6500]" : "stroke-[2.1]"}`} />
              <span className="absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#EF4444] px-1 text-[9px] font-extrabold text-white ring-2 ring-white">
                2
              </span>
            </span>
            <span>Chats</span>
          </Link>

          {/* 3. Post Ad (Large Elevated Orange Circular Plus Button) */}
          <div className="flex flex-col items-center justify-end pb-0.5">
            <button
              type="button"
              onClick={() => setPostOpen(true)}
              aria-label="Post Ad"
              className="group flex flex-col items-center focus:outline-none"
            >
              <span className="-mt-7 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-b from-[#FF8B00] to-[#FF5200] text-white shadow-[0_6px_18px_rgba(255,101,0,0.45)] ring-4 ring-white transition-transform active:scale-95">
                <Plus className="h-7 w-7 stroke-[2.8]" />
              </span>
              <span className="mt-0.5 text-[11px] font-extrabold text-[#FF6500]">Post Ad</span>
            </button>
          </div>

          {/* 4. My Ads */}
          <Link
            href="/dashboard/listings"
            className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-bold transition ${
              isMyAds ? "text-[#FF6500]" : "text-[#07165B] hover:text-[#0879E8]"
            }`}
          >
            <FileText className={`h-5 w-5 ${isMyAds ? "text-[#FF6500]" : "stroke-[2.1]"}`} />
            <span>My Ads</span>
          </Link>

          {/* 5. Account */}
          <Link
            href="/dashboard"
            className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-bold transition ${
              isAccount ? "text-[#FF6500]" : "text-[#07165B] hover:text-[#0879E8]"
            }`}
          >
            <User className={`h-5 w-5 ${isAccount ? "text-[#FF6500]" : "stroke-[2.1]"}`} />
            <span>Account</span>
          </Link>
        </div>
      </nav>

      <PostAdModal open={postOpen} onClose={() => setPostOpen(false)} />
    </>
  );
}

export const BottomMobileNav = DealBayMobileBottomNav;
