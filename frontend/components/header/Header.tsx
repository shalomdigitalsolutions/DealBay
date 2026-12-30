"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  Bookmark,
  Check,
  ChevronDown,
  Heart,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Plus,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { POPULAR_MOBILE_CITIES, useSelectedCity } from "@/lib/location";
import { DealBayLogo } from "@/components/common/DealBayLogo";
import { SearchBar } from "@/components/common/SearchBar";
import { PostAdModal } from "@/components/modals/PostAdModal";
import { DealBayMobileHeader } from "@/components/navigation/DealBayMobileHeader";

const NAV_MODULES = [
  { label: "Classifieds", href: "/classifieds" },
  { label: "B2B Marketplace", href: "/b2b" },
  { label: "Jobs", href: "/jobs" },
  { label: "Matrimony", href: "/matrimony" },
  { label: "Local Services", href: "/services" },
  { label: "Digital Skills", href: "/education" },
];

const GUEST_PREVIEW_NOTIFICATIONS = [
  {
    id: 1,
    title: "Classifieds Marketplace Live",
    message: "Buy & sell new or used mobiles, cars, furniture & electronics near you.",
    href: "/classifieds",
  },
  {
    id: 2,
    title: "New Jobs in Hyderabad & Bengaluru",
    message: "12+ verified Full Stack & Data Analyst openings added today.",
    href: "/jobs",
  },
  {
    id: 3,
    title: "Instant Home Services Available",
    message: "Book verified electricians, plumbers & salon experts near you.",
    href: "/services",
  },
];

export function Header() {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const { user, logout, isAdmin } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [postOpen, setPostOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  const [selectedCity, setSelectedCity] = useSelectedCity();

  const { data: notifData } = useQuery({
    queryKey: ["unread-notifications", user?.id],
    queryFn: () =>
      api.get<{
        unread_count: number;
        results?: { id: number; title: string; message: string; link?: string; is_read: boolean }[];
      }>("/notifications/?unread=1"),
    enabled: Boolean(user),
  });

  const unreadCount = user ? notifData?.unread_count ?? 0 : 0;
  const isModuleRoute =
    pathname.startsWith("/b2b") ||
    pathname.startsWith("/jobs") ||
    pathname.startsWith("/matrimony") ||
    pathname.startsWith("/education") ||
    pathname.startsWith("/services");

  return (
    <>
      <header className="sticky top-0 z-40 bg-white shadow-[0_2px_12px_rgba(7,22,91,0.06)]">
        {/* Desktop Top Utility Bar */}
        <div className="hidden border-b border-blue-950/10 bg-[#07165B] text-xs text-blue-100 md:block">
          <div className="dealbay-container flex h-8 items-center justify-between">
            <p className="truncate font-medium">
              DealBay India — Everything You Need. One Place. • Classifieds • B2B • Jobs • Matrimony • Services • Learning
            </p>
            <div className="flex items-center gap-5 font-semibold">
              <Link href="/explore" className="transition hover:text-[#FFD900]">
                Explore All
              </Link>
              <Link href="/classifieds/post" className="text-[#FFD900] transition hover:text-white">
                Post Free Ad
              </Link>
              <Link href="/help" className="transition hover:text-white">
                Help &amp; Support
              </Link>
            </div>
          </div>
        </div>

        {/* Mobile Header (< md): Module header for individual modules, Homepage header for / and non-module routes */}
        {isModuleRoute ? (
          <DealBayMobileHeader
            rightAction="notifications"
            moduleMenuLinks={NAV_MODULES}
          />
        ) : (
          <div className="overflow-x-clip bg-white md:hidden">
            {/* Compact OLX-style Top Row: Logo left, Location + Wishlist + Notification right */}
            <div className="mx-auto flex h-[54px] items-center justify-between gap-1 px-2 min-[360px]:gap-2 min-[360px]:px-3">
              <Link href="/" aria-label="DealBay Home" className="flex shrink-0 items-center">
                <DealBayLogo size="sm" />
              </Link>

              <div className="flex min-w-0 items-center gap-0.5 min-[360px]:gap-1">
                <button
                  type="button"
                  onClick={() => setCityOpen(true)}
                  aria-label="Select location"
                  className="flex min-w-0 max-w-[96px] items-center gap-0.5 rounded-full border border-slate-200 bg-[#F4F6F9] px-2 py-1 text-[10.5px] font-bold text-[#07165B] transition active:scale-[0.98] hover:border-[#0879E8] min-[360px]:max-w-[128px] min-[360px]:gap-1 min-[360px]:px-2.5 min-[360px]:py-1.5 min-[360px]:text-[11.5px]"
                >
                  <MapPin className="h-3 w-3 shrink-0 text-[#FF6500] min-[360px]:h-3.5 min-[360px]:w-3.5" />
                  <span className="truncate">{selectedCity}</span>
                  <ChevronDown className="h-2.5 w-2.5 shrink-0 text-slate-500 min-[360px]:h-3 min-[360px]:w-3" />
                </button>

                <Link
                  href="/saved"
                  aria-label="Wishlist"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#07165B] transition hover:bg-[#E7F6FF] min-[360px]:h-9 min-[360px]:w-9"
                >
                  <Heart className="h-[18px] w-[18px] stroke-[2.1] min-[360px]:h-[20px] min-[360px]:w-[20px]" />
                </Link>

                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-label="Notifications"
                  className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#07165B] transition hover:bg-[#E7F6FF] min-[360px]:h-9 min-[360px]:w-9"
                >
                  <Bell className="h-[18px] w-[18px] stroke-[2.1] min-[360px]:h-[20px] min-[360px]:w-[20px]" />
                  {unreadCount > 0 && (
                    <span className="absolute right-0 top-0 flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-[#EF4444] px-1 text-[9px] font-extrabold text-white ring-2 ring-white min-[360px]:right-0.5 min-[360px]:top-0.5 min-[360px]:h-[17px] min-[360px]:min-w-[17px] min-[360px]:text-[9.5px]">
                      {unreadCount}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Full-width OLX-style Rounded Search Bar */}
            <div className="border-b border-slate-100 px-3 pb-2.5 pt-0.5">
              <SearchBar
                variant="mobile"
                placeholder="Search Products, Jobs, Services..."
                city={selectedCity}
              />
            </div>
          </div>
        )}

        {/* Desktop Header (>= md) */}
        <div className="hidden md:block">
          <div className="dealbay-container flex h-[74px] items-center justify-between gap-2.5 lg:gap-5">
            <Link href="/" className="shrink-0">
              <DealBayLogo showTagline size="sm" className="lg:hidden" />
              <DealBayLogo showTagline size="md" className="hidden lg:inline-flex" />
            </Link>

            <div className="mx-auto flex min-w-0 max-w-[235px] flex-1 lg:max-w-xl">
              <SearchBar variant="desktop" />
            </div>

            <div className="flex shrink-0 items-center gap-1.5 lg:gap-2.5">
              <button
                type="button"
                onClick={() => setPostOpen(true)}
                className="dealbay-btn-orange px-3 py-1.5 text-xs shadow-sm lg:px-4 lg:py-2"
              >
                <Plus className="h-4 w-4 stroke-[2.6]" />
                Post Ad
              </button>

              <Link
                href="/saved"
                className="hidden h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-[#F7F9FC] text-[#07165B] transition hover:border-[#0879E8] hover:bg-[#E7F6FF] hover:text-[#0879E8] lg:flex"
                title="Saved Ads & Items"
                aria-label="Saved Items"
              >
                <Bookmark className="h-[18px] w-[18px]" />
              </Link>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-label="Notifications"
                  title="Notifications"
                  className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-[#F7F9FC] text-[#07165B] transition hover:border-[#0879E8] hover:bg-[#E7F6FF] hover:text-[#0879E8] lg:h-10 lg:w-10"
                >
                  <Bell className="h-[17px] w-[17px] lg:h-[18px] lg:w-[18px]" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#EF4444] px-1 text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>
              </div>

              {user ? (
                <div className="relative flex items-center gap-2">
                  <Link
                    href="/dashboard/messages"
                    className="hidden h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-[#F7F9FC] text-[#07165B] transition hover:border-[#0879E8] hover:bg-[#E7F6FF] hover:text-[#0879E8] lg:flex"
                    title="Messages"
                  >
                    <MessageSquare className="h-[18px] w-[18px]" />
                  </Link>

                  <button
                    type="button"
                    onClick={() => setAccountOpen((o) => !o)}
                    className="flex items-center gap-2 rounded-full border border-slate-200 bg-[#F7F9FC] px-3.5 py-2 text-xs font-bold text-[#07165B] transition hover:border-[#0879E8] hover:bg-[#E7F6FF]"
                  >
                    <User className="h-4 w-4 text-[#0879E8]" />
                    <span className="hidden max-w-[100px] truncate lg:inline">{user.full_name}</span>
                    <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                  </button>

                  {accountOpen && (
                    <div
                      onMouseLeave={() => setAccountOpen(false)}
                      className="absolute right-0 top-12 z-50 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"
                    >
                      <div className="border-b border-slate-100 px-3 py-2">
                        <p className="truncate text-sm font-bold text-[#07165B]">{user.full_name}</p>
                        <p className="truncate text-xs text-slate-500">{user.email}</p>
                      </div>
                      <Link
                        href="/dashboard"
                        onClick={() => setAccountOpen(false)}
                        className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-[#07165B] hover:bg-[#E7F6FF]"
                      >
                        <LayoutDashboard className="h-4 w-4 text-[#0879E8]" /> User Dashboard
                      </Link>
                      {isAdmin && (
                        <Link
                          href="/management"
                          onClick={() => setAccountOpen(false)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#0879E8] hover:bg-[#E7F6FF]"
                        >
                          <ShieldCheck className="h-4 w-4" /> Admin Console
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          setAccountOpen(false);
                          await logout();
                          router.push("/");
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                      >
                        <LogOut className="h-4 w-4" /> Logout
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-1.5 lg:gap-2">
                  <Link
                    href="/login"
                    className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-bold text-[#07165B] transition hover:border-[#0879E8] hover:text-[#0879E8] lg:px-4 lg:py-2"
                  >
                    Login
                  </Link>
                  <Link
                    href="/register"
                    className="rounded-full bg-[#E7F6FF] px-3 py-1.5 text-xs font-bold text-[#07165B] transition hover:bg-[#0879E8] hover:text-white lg:px-4 lg:py-2"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Desktop Module Sub-Nav */}
          <nav className="border-t border-slate-100 bg-white">
            <div className="dealbay-container flex h-11 items-center justify-between gap-4 text-xs font-bold text-[#07165B]">
              <div className="no-scrollbar flex items-center gap-4 overflow-x-auto whitespace-nowrap lg:gap-6">
                <Link
                  href="/"
                  className={`transition hover:text-[#FF6500] ${pathname === "/" ? "text-[#FF6500]" : ""}`}
                >
                  Home
                </Link>
                <Link
                  href="/explore"
                  className={`transition hover:text-[#FF6500] ${pathname === "/explore" ? "text-[#FF6500]" : ""}`}
                >
                  All Services
                </Link>
                {NAV_MODULES.map((m) => {
                  const active = pathname === m.href || pathname.startsWith(`${m.href}/`);
                  return (
                    <Link
                      key={m.href}
                      href={m.href}
                      className={`transition hover:text-[#0879E8] ${active ? "text-[#FF6500]" : ""}`}
                    >
                      {m.label}
                    </Link>
                  );
                })}
              </div>
              <div className="flex items-center gap-4 text-xs font-semibold text-slate-500">
                <Link href="/about" className="hover:text-[#0879E8]">
                  About
                </Link>
                <Link href="/contact" className="hover:text-[#0879E8]">
                  Contact
                </Link>
              </div>
            </div>
          </nav>
        </div>

        {/* Notification Popover (Mobile + Desktop) */}
        {notifOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
            <div className="dealbay-container relative z-50">
              <div className="absolute right-3 top-1 w-[calc(100vw-24px)] max-w-sm rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xl sm:right-6">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <span className="text-sm font-extrabold text-[#07165B]">Notifications ({unreadCount})</span>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    aria-label="Close notifications"
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-[#07165B]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-2.5 space-y-2">
                  {(user && notifData?.results?.length
                    ? notifData.results.slice(0, 3).map((n) => ({
                        id: n.id,
                        title: n.title,
                        message: n.message,
                        href: n.link || "/dashboard/notifications",
                      }))
                    : GUEST_PREVIEW_NOTIFICATIONS
                  ).map((item) => (
                    <Link
                      key={item.id}
                      href={item.href}
                      onClick={() => setNotifOpen(false)}
                      className="block rounded-xl bg-[#F7F9FC] p-2.5 transition hover:bg-[#E7F6FF]"
                    >
                      <p className="text-xs font-bold text-[#07165B]">{item.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">{item.message}</p>
                    </Link>
                  ))}
                </div>
                <Link
                  href="/dashboard/notifications"
                  onClick={() => setNotifOpen(false)}
                  className="mt-3 block rounded-xl bg-[#0879E8] py-2 text-center text-xs font-bold text-white transition hover:bg-[#07165B]"
                >
                  {user ? "View All Notifications" : "Sign In for Personal Alerts"}
                </Link>
              </div>
            </div>
          </>
        )}

        {/* Mobile Slide-out Navigation Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden">
            <div className="flex h-full w-72 max-w-[85vw] flex-col overflow-y-auto bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
                <DealBayLogo size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="rounded-xl p-1.5 text-[#07165B] hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="border-b border-slate-100 bg-[#E7F6FF]/60 px-4 py-3">
                {user ? (
                  <div>
                    <p className="text-sm font-extrabold text-[#07165B]">{user.full_name}</p>
                    <p className="truncate text-xs text-slate-600">{user.email}</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/login"
                      onClick={() => setMobileOpen(false)}
                      className="rounded-full border border-[#0879E8]/30 bg-white py-2 text-center text-xs font-bold text-[#07165B]"
                    >
                      Login
                    </Link>
                    <Link
                      href="/register"
                      onClick={() => setMobileOpen(false)}
                      className="rounded-full bg-[#0879E8] py-2 text-center text-xs font-bold text-white"
                    >
                      Register
                    </Link>
                  </div>
                )}
              </div>

              <div className="flex-1 space-y-4 p-4">
                <div>
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    DealBay Modules
                  </p>
                  <div className="space-y-1 text-sm font-bold text-[#07165B]">
                    <Link
                      href="/"
                      onClick={() => setMobileOpen(false)}
                      className="block rounded-xl px-3 py-2 hover:bg-[#E7F6FF]"
                    >
                      Home
                    </Link>
                    <Link
                      href="/explore"
                      onClick={() => setMobileOpen(false)}
                      className="block rounded-xl px-3 py-2 hover:bg-[#E7F6FF]"
                    >
                      Our Services
                    </Link>
                    {NAV_MODULES.map((m) => (
                      <Link
                        key={m.href}
                        href={m.href}
                        onClick={() => setMobileOpen(false)}
                        className="block rounded-xl px-3 py-2 hover:bg-[#E7F6FF]"
                      >
                        {m.label}
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      setPostOpen(true);
                    }}
                    className="dealbay-btn-orange w-full text-xs"
                  >
                    <Plus className="h-4 w-4" /> Post Your Ad
                  </button>
                  <div className="mt-3 space-y-1 text-xs font-semibold text-slate-600">
                    <Link href="/saved" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 hover:bg-slate-50">
                      Saved Items
                    </Link>
                    <Link href="/classifieds/post" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 font-bold text-[#FF6500] hover:bg-[#FFF2B8]/40">
                      Post Free Ad
                    </Link>
                    <Link href="/dashboard" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 hover:bg-slate-50">
                      My Account &amp; Dashboard
                    </Link>
                    <Link href="/help" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 hover:bg-slate-50">
                      Help &amp; Support
                    </Link>
                    {user && (
                      <button
                        type="button"
                        onClick={async () => {
                          setMobileOpen(false);
                          await logout();
                          router.push("/");
                        }}
                        className="w-full rounded-lg px-3 py-2 text-left text-red-600 hover:bg-red-50"
                      >
                        Logout
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
            <div className="flex-1 bg-[#07165B]/45 backdrop-blur-[1px]" onClick={() => setMobileOpen(false)} />
          </div>
        )}
      </header>

      <PostAdModal open={postOpen} onClose={() => setPostOpen(false)} />

      {/* Mobile Location Picker Bottom Sheet */}
      {cityOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose location"
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#07165B]/50 backdrop-blur-[1px] md:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCityOpen(false);
          }}
        >
          <div className="max-h-[75vh] w-full overflow-y-auto rounded-t-[24px] bg-white p-4 pb-6 shadow-2xl">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200" />
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#FF6500]" />
                <h2 className="text-base font-extrabold text-[#07165B]">Select Location</h2>
              </div>
              <button
                type="button"
                onClick={() => setCityOpen(false)}
                aria-label="Close location picker"
                className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {POPULAR_MOBILE_CITIES.map((city) => {
                const active = selectedCity === city;
                return (
                  <button
                    key={city}
                    type="button"
                    onClick={() => {
                      setSelectedCity(city);
                      setCityOpen(false);
                    }}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition ${
                      active
                        ? "border-[#0879E8] bg-[#E7F6FF] text-[#0879E8]"
                        : "border-slate-200 bg-[#F8FAFC] text-[#07165B] hover:border-[#0879E8]/50"
                    }`}
                  >
                    <span className="truncate">{city}</span>
                    {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
