"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  PlusCircle,
  Search,
  ShieldCheck,
  ShoppingCart,
  User,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { PostAdModal } from "@/components/modals/PostAdModal";

const NAV_MODULES = [
  { label: "Shopping", href: "/shopping" },
  { label: "B2B", href: "/b2b" },
  { label: "Jobs", href: "/jobs" },
  { label: "Matrimony", href: "/matrimony" },
  { label: "Services", href: "/services" },
  { label: "Education", href: "/education" },
];

export function Header() {
  const router = useRouter();
  const { user, logout, isAdmin } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [postOpen, setPostOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const { data: notifData } = useQuery({
    queryKey: ["unread-notifications", user?.id],
    queryFn: () => api.get<{ unread_count: number }>("/notifications/?unread=1"),
    enabled: Boolean(user),
  });

  const { data: cartData } = useQuery({
    queryKey: ["cart-summary", user?.id],
    queryFn: () => api.get<{ item_count: number }>("/shopping/cart/"),
    enabled: Boolean(user),
  });

  const unreadCount = notifData?.unread_count || 0;
  const cartCount = cartData?.item_count || 0;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
    setMobileOpen(false);
  };

  const handlePostAdClick = () => {
    if (!user) {
      router.push("/login?next=/dashboard/listings");
      return;
    }
    setPostOpen(true);
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="border-b border-slate-100 bg-[#123B63] text-xs text-blue-100">
          <div className="dealbay-container flex h-8 items-center justify-between">
            <p className="truncate font-medium">
              DealBay India — Everything You Need, One Place • Shopping • B2B • Jobs • Matrimony • Services • Learning
            </p>
            <div className="hidden items-center gap-4 sm:flex">
              <Link href="/explore" className="hover:text-white">
                Explore All
              </Link>
              <Link href="/help" className="hover:text-white">
                Help & Support
              </Link>
            </div>
          </div>
        </div>

        <div className="dealbay-container flex h-16 items-center justify-between gap-4">
          <Link href="/" className="flex shrink-0 items-center">
            <img
              src="/images/dealbay-logo.png"
              alt="DealBay India — Everything You Need, One Place"
              className="h-10 w-auto sm:h-12"
            />
          </Link>

          <form onSubmit={handleSearch} className="hidden max-w-md flex-1 md:flex">
            <div className="relative w-full">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products, suppliers, jobs, services, courses..."
                className="w-full rounded-xl border border-slate-200 bg-[#F7F9FC] py-2 pl-10 pr-20 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1769AA] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg bg-[#1769AA] px-3 py-1 text-xs font-semibold text-white hover:bg-[#123B63]"
              >
                Search
              </button>
            </div>
          </form>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePostAdClick}
              className="hidden items-center gap-1.5 rounded-xl bg-[#1769AA] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#123B63] sm:inline-flex"
            >
              <PlusCircle className="h-4 w-4" />
              Post Your Ad
            </button>

            <Link
              href="/shopping/cart"
              className="relative rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-[#EAF3FC] hover:text-[#1769AA]"
              title="Shopping Cart"
            >
              <ShoppingCart className="h-5 w-5" />
              {cartCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#1769AA] px-1 text-[10px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </Link>

            {user ? (
              <div className="relative flex items-center gap-1.5">
                <Link
                  href="/dashboard/messages"
                  className="hidden rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-[#EAF3FC] hover:text-[#1769AA] sm:inline-flex"
                  title="Messages"
                >
                  <MessageSquare className="h-5 w-5" />
                </Link>
                <Link
                  href="/dashboard/notifications"
                  className="relative rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-[#EAF3FC] hover:text-[#1769AA]"
                  title="Notifications"
                >
                  <Bell className="h-5 w-5" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </Link>

                <button
                  onClick={() => setAccountOpen((o) => !o)}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-[#F7F9FC] px-3 py-1.5 text-sm font-semibold text-[#123B63] hover:border-[#1769AA]"
                >
                  <User className="h-4 w-4 text-[#1769AA]" />
                  <span className="hidden max-w-[110px] truncate lg:inline">{user.full_name}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                </button>

                {accountOpen && (
                  <div
                    onMouseLeave={() => setAccountOpen(false)}
                    className="absolute right-0 top-12 z-50 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"
                  >
                    <div className="border-b border-slate-100 px-3 py-2">
                      <p className="truncate text-sm font-semibold text-slate-900">{user.full_name}</p>
                      <p className="truncate text-xs text-slate-500">{user.email}</p>
                    </div>
                    <Link
                      href="/dashboard"
                      onClick={() => setAccountOpen(false)}
                      className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-[#EAF3FC] hover:text-[#1769AA]"
                    >
                      <LayoutDashboard className="h-4 w-4" /> User Dashboard
                    </Link>
                    {isAdmin && (
                      <Link
                        href="/management"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-[#1769AA] hover:bg-[#EAF3FC]"
                      >
                        <ShieldCheck className="h-4 w-4" /> Admin Console
                      </Link>
                    )}
                    <button
                      onClick={async () => {
                        setAccountOpen(false);
                        await logout();
                        router.push("/");
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                    >
                      <LogOut className="h-4 w-4" /> Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="hidden items-center gap-2 sm:flex">
                <Link
                  href="/login"
                  className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#1769AA] hover:text-[#1769AA]"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  className="rounded-xl bg-[#EAF3FC] px-3.5 py-2 text-xs font-semibold text-[#1769AA] hover:bg-[#1769AA] hover:text-white"
                >
                  Register
                </Link>
              </div>
            )}

            <button
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle Menu"
              className="rounded-xl border border-slate-200 p-2 text-slate-700 md:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Desktop Sub-Nav */}
        <nav className="hidden border-t border-slate-100 bg-white md:block">
          <div className="dealbay-container flex h-11 items-center justify-between text-sm font-medium text-slate-700">
            <div className="flex items-center gap-6">
              <Link href="/" className="hover:text-[#1769AA]">
                Home
              </Link>
              <Link href="/explore" className="hover:text-[#1769AA]">
                Explore
              </Link>
              {NAV_MODULES.map((m) => (
                <Link key={m.href} href={m.href} className="hover:text-[#1769AA]">
                  {m.label}
                </Link>
              ))}
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-500">
              <Link href="/about" className="hover:text-[#1769AA]">
                About DealBay
              </Link>
              <Link href="/contact" className="hover:text-[#1769AA]">
                Contact
              </Link>
            </div>
          </div>
        </nav>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
            <form onSubmit={handleSearch} className="mb-3 flex gap-2">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search across all 6 services..."
                className="dealbay-input"
              />
              <button type="submit" className="dealbay-btn-primary shrink-0 px-4">
                Go
              </button>
            </form>
            <div className="grid grid-cols-2 gap-2 text-sm font-medium">
              <Link href="/" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 hover:bg-slate-50">
                Home
              </Link>
              <Link href="/explore" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 hover:bg-slate-50">
                Explore
              </Link>
              {NAV_MODULES.map((m) => (
                <Link
                  key={m.href}
                  href={m.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2 hover:bg-slate-50"
                >
                  {m.label}
                </Link>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
              <button onClick={handlePostAdClick} className="dealbay-btn-primary w-full">
                <PlusCircle className="h-4 w-4" /> Post Your Ad
              </button>
              {!user && (
                <div className="grid w-full grid-cols-2 gap-2">
                  <Link href="/login" onClick={() => setMobileOpen(false)} className="dealbay-btn-secondary text-center">
                    Login
                  </Link>
                  <Link href="/register" onClick={() => setMobileOpen(false)} className="dealbay-btn-primary text-center">
                    Register
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <PostAdModal open={postOpen} onClose={() => setPostOpen(false)} />
    </>
  );
}
