"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Bell,
  ChevronDown,
  Heart,
  LogOut,
  MapPin,
  Package,
  Search,
  ShoppingBag,
  ShoppingCart,
  Store,
  User,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { clearGuestCart, getGuestCart } from "@/lib/guestCart";
import { DealBayLogo } from "@/components/common/DealBayLogo";
import { DealBayMobileHeader } from "@/components/navigation/DealBayMobileHeader";

const SHOPPING_NAV_LINKS = [
  { label: "All Categories", href: "/shopping/categories" },
  { label: "Electronics", href: "/shopping/products?category=electronics" },
  { label: "Mobiles", href: "/shopping/products?category=mobiles" },
  { label: "Fashion", href: "/shopping/products?category=fashion" },
  { label: "Home & Kitchen", href: "/shopping/products?category=home-kitchen" },
  { label: "Grocery", href: "/shopping/products?category=grocery" },
  { label: "Beauty", href: "/shopping/products?category=beauty" },
  { label: "Appliances", href: "/shopping/products?category=home-kitchen&search=Kettle" },
  { label: "Furniture", href: "/shopping/products?category=furniture" },
  { label: "Sports", href: "/shopping/products?category=sports" },
  { label: "Books", href: "/shopping/products?category=books" },
];

const DELIVERY_PRESETS = [
  { city: "Hyderabad", pincode: "500081" },
  { city: "Bengaluru", pincode: "560001" },
  { city: "Chennai", pincode: "600001" },
  { city: "Mumbai", pincode: "400001" },
  { city: "Vijayawada", pincode: "520001" },
  { city: "Pune", pincode: "411001" },
];

export function ShoppingHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const qc = useQueryClient();
  const { user, logout } = useAuth();

  const [searchQuery, setSearchQuery] = useState("");
  const [searchCat, setSearchCat] = useState("");
  const [locationLabel, setLocationLabel] = useState("Hyderabad 500081");
  const [locationOpen, setLocationOpen] = useState(false);
  const [customPin, setCustomPin] = useState("");
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [guestCount, setGuestCount] = useState(0);

  useEffect(() => {
    const savedLoc = localStorage.getItem("dealbay_delivery_location");
    if (savedLoc) setLocationLabel(savedLoc);

    const syncGuest = () => {
      const items = getGuestCart();
      setGuestCount(items.reduce((acc, it) => acc + it.quantity, 0));
    };
    syncGuest();
    window.addEventListener("dealbay-guest-cart-updated", syncGuest);
    return () => window.removeEventListener("dealbay-guest-cart-updated", syncGuest);
  }, []);

  useEffect(() => {
    if (!user) return;
    const guestItems = getGuestCart();
    if (guestItems.length === 0) return;
    api
      .post("/shopping/cart/merge/", {
        items: guestItems.map((it) => ({
          product_id: it.product_id,
          quantity: it.quantity,
          selected_variant: it.selected_variant || "",
        })),
      })
      .then(() => {
        clearGuestCart();
        qc.invalidateQueries({ queryKey: ["cart-summary"] });
        qc.invalidateQueries({ queryKey: ["shopping-cart"] });
      })
      .catch(() => {});
  }, [user, qc]);

  const { data: cartData } = useQuery({
    queryKey: ["cart-summary", user?.id],
    queryFn: () => api.get<{ item_count: number }>("/shopping/cart/"),
    enabled: Boolean(user),
  });

  const { data: wishlistData } = useQuery({
    queryKey: ["wishlist-summary", user?.id],
    queryFn: () => api.get<{ results: { id: number }[] }>("/shopping/wishlist/"),
    enabled: Boolean(user),
  });

  const { data: notifData } = useQuery({
    queryKey: ["unread-notifications", user?.id],
    queryFn: () => api.get<{ unread_count: number }>("/notifications/?unread=1"),
    enabled: Boolean(user),
  });

  const cartCount = user ? cartData?.item_count ?? 0 : guestCount;
  const wishlistCount = user ? wishlistData?.results?.length ?? 0 : 0;
  const unreadCount = user ? notifData?.unread_count ?? 0 : 3;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set("search", searchQuery.trim());
    if (searchCat) params.set("category", searchCat);
    router.push(`/shopping/products${params.toString() ? `?${params.toString()}` : ""}`);
    setMobileMenuOpen(false);
  };

  const selectLocation = (label: string) => {
    setLocationLabel(label);
    localStorage.setItem("dealbay_delivery_location", label);
    setLocationOpen(false);
  };

  const handleCustomPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (/^\d{6}$/.test(customPin.trim())) {
      selectLocation(`PIN ${customPin.trim()}`);
      setCustomPin("");
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full overflow-x-clip bg-white shadow-[0_2px_12px_rgba(7,22,91,0.06)]">
        {/* Top Information Bar (Desktop & Tablet >= md) */}
        <div className="hidden bg-[#07165B] text-[11px] text-blue-100 md:block">
          <div className="mx-auto flex min-h-[32px] max-w-[1440px] items-center justify-between gap-2 px-3 py-1 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <Link
                href="/"
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold text-white transition hover:bg-white/25"
              >
                <ArrowLeft className="h-3 w-3" />
                <span>DealBay Home</span>
              </Link>
              <span className="hidden text-blue-300 sm:inline">•</span>
              <span className="hidden truncate font-medium sm:inline">Shopping Marketplace • Pan-India Delivery</span>
            </div>

            <div className="flex shrink-0 items-center gap-3 md:gap-4">
              <button
                type="button"
                onClick={() => setLocationOpen((o) => !o)}
                className="inline-flex items-center gap-1 text-[10px] font-bold text-[#FFD900] hover:text-white xl:hidden"
                aria-label="Change delivery location"
              >
                <MapPin className="h-3 w-3 shrink-0" />
                <span className="max-w-[100px] truncate sm:max-w-[130px]">{locationLabel}</span>
              </button>

              <div className="hidden items-center gap-4 font-semibold md:flex">
                <Link href="/help" className="hover:text-white">
                  Help Center
                </Link>
                <Link href="/shopping/account/orders" className="hover:text-white">
                  Track Order
                </Link>
                <Link href="/shopping/seller" className="font-bold text-[#FFD900] hover:text-white">
                  Sell on DealBay
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Mobile Shopping Header (< md) */}
        <DealBayMobileHeader
          rightAction="cart"
          cartCountOverride={cartCount || 3}
          moduleMenuLinks={[
            { label: "All Categories", href: "/shopping/categories" },
            { label: "Deals & Offers", href: "/shopping/products?is_deal=1" },
            { label: "My Wishlist", href: "/shopping/wishlist" },
            { label: "My Shopping Orders", href: "/shopping/account/orders" },
            { label: "Seller Central", href: "/shopping/seller/dashboard" },
          ]}
        />

        {/* Desktop Shopping Header (>= md) */}
        <div className="hidden bg-white md:block">
          <div className="mx-auto flex h-[74px] max-w-[1440px] items-center justify-between gap-2.5 px-4 lg:gap-4 lg:px-8">
            <div className="flex shrink-0 items-center gap-2 lg:gap-3">
              <Link href="/shopping" className="flex items-center gap-2">
                <DealBayLogo showTagline size="sm" className="lg:hidden" />
                <DealBayLogo showTagline size="md" className="hidden lg:inline-flex" />
                <span className="hidden rounded-full bg-[#FFD900] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#07165B] lg:inline-flex">
                  Shopping
                </span>
              </Link>

              <div className="relative hidden xl:block">
                <button
                  type="button"
                  onClick={() => setLocationOpen((o) => !o)}
                  className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-[#F7F9FC] px-3 py-1.5 text-left text-xs hover:border-[#0879E8] hover:bg-[#E7F6FF]"
                >
                  <MapPin className="h-4 w-4 shrink-0 text-[#FF6500]" />
                  <div>
                    <span className="block text-[10px] text-slate-500">Deliver to</span>
                    <span className="font-bold text-[#07165B]">{locationLabel}</span>
                  </div>
                </button>
              </div>
            </div>

            <form onSubmit={handleSearch} className="mx-1 min-w-0 max-w-[260px] flex-1 lg:mx-2 lg:max-w-xl">
              <div className="flex h-10 w-full items-center overflow-hidden rounded-full border border-slate-200 bg-white pl-3 pr-1.5 shadow-sm focus-within:border-[#0879E8] lg:h-11">
                <select
                  aria-label="Search category"
                  value={searchCat}
                  onChange={(e) => setSearchCat(e.target.value)}
                  className="mr-2 hidden border-r border-slate-200 bg-transparent pr-2 text-xs font-bold text-[#07165B] focus:outline-none lg:block"
                >
                  <option value="">All</option>
                  <option value="mobiles">Mobiles</option>
                  <option value="electronics">Electronics</option>
                  <option value="laptops">Laptops</option>
                  <option value="fashion">Fashion</option>
                  <option value="sarees">Sarees</option>
                  <option value="home-kitchen">Home &amp; Kitchen</option>
                  <option value="grocery">Grocery</option>
                  <option value="beauty">Beauty</option>
                  <option value="furniture">Furniture</option>
                </select>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search smartphones, sarees..."
                  className="min-w-0 flex-1 bg-transparent text-xs text-[#07165B] placeholder:text-slate-400 focus:outline-none lg:text-sm"
                />
                <button
                  type="submit"
                  aria-label="Search products"
                  className="flex shrink-0 items-center gap-1.5 rounded-full bg-[#0879E8] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#07165B] lg:px-4"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span className="hidden lg:inline">Search</span>
                </button>
              </div>
            </form>

            <div className="flex shrink-0 items-center gap-1.5 lg:gap-2">
              <Link
                href="/shopping/wishlist"
                aria-label="Wishlist"
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-[#F7F9FC] text-xs font-bold text-[#07165B] transition hover:border-[#0879E8] hover:bg-[#E7F6FF] lg:h-auto lg:w-auto lg:gap-1.5 lg:px-3 lg:py-2"
              >
                <Heart className="h-4 w-4 text-[#FF6500]" />
                <span className="hidden lg:inline">Wishlist</span>
                {wishlistCount > 0 && (
                  <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#FFD900] px-1 text-[10px] font-extrabold text-[#07165B]">
                    {wishlistCount}
                  </span>
                )}
              </Link>

              <Link
                href="/shopping/cart"
                aria-label="Shopping Cart"
                className="relative flex items-center gap-1 rounded-full border border-slate-200 bg-[#F7F9FC] px-2.5 py-1.5 text-xs font-bold text-[#07165B] transition hover:border-[#0879E8] hover:bg-[#E7F6FF] lg:gap-1.5 lg:px-3 lg:py-2"
              >
                <ShoppingCart className="h-4 w-4 text-[#0879E8]" />
                <span className="hidden lg:inline">Cart</span>
                <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#FF6500] px-1 text-[10px] font-extrabold text-white">
                  {cartCount}
                </span>
              </Link>

              <Link
                href="/dashboard/notifications"
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-[#F7F9FC] text-[#07165B] hover:border-[#0879E8] hover:bg-[#E7F6FF] lg:h-10 lg:w-10"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#EF4444] px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </Link>

              {user ? (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setAccountOpen((o) => !o)}
                    className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-[#F7F9FC] px-3 py-2 text-xs font-bold text-[#07165B] hover:border-[#0879E8]"
                  >
                    <User className="h-4 w-4 text-[#0879E8]" />
                    <span className="hidden max-w-[90px] truncate lg:inline">{user.full_name.split(" ")[0]}</span>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>

                  {accountOpen && (
                    <div
                      onMouseLeave={() => setAccountOpen(false)}
                      className="absolute right-0 top-11 z-50 w-60 rounded-2xl border border-slate-200 bg-white p-2 text-[#07165B] shadow-2xl"
                    >
                      <div className="border-b border-slate-100 px-3 py-2">
                        <p className="truncate text-sm font-bold">{user.full_name}</p>
                        <p className="truncate text-[11px] text-slate-500">{user.email}</p>
                      </div>
                      <Link href="/shopping/account/orders" onClick={() => setAccountOpen(false)} className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold hover:bg-[#E7F6FF]">
                        <Package className="h-4 w-4 text-[#0879E8]" /> My Shopping Orders
                      </Link>
                      <Link href="/shopping/wishlist" onClick={() => setAccountOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold hover:bg-[#E7F6FF]">
                        <Heart className="h-4 w-4 text-[#FF6500]" /> My Wishlist
                      </Link>
                      <Link href="/shopping/account/addresses" onClick={() => setAccountOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold hover:bg-[#E7F6FF]">
                        <MapPin className="h-4 w-4 text-[#0879E8]" /> Shopping Addresses
                      </Link>
                      <Link href="/shopping/account/reviews" onClick={() => setAccountOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold hover:bg-[#E7F6FF]">
                        <ShoppingBag className="h-4 w-4 text-[#0879E8]" /> My Reviews &amp; Returns
                      </Link>
                      <Link href="/shopping/seller/dashboard" onClick={() => setAccountOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#0879E8] hover:bg-[#E7F6FF]">
                        <Store className="h-4 w-4" /> Seller Central
                      </Link>
                      <button
                        type="button"
                        onClick={async () => {
                          setAccountOpen(false);
                          await logout();
                          router.push("/shopping");
                        }}
                        className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        <LogOut className="h-4 w-4" /> Logout
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  href={`/login?next=${encodeURIComponent(pathname || "/shopping")}`}
                  className="rounded-full bg-[#0879E8] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#07165B] lg:px-4 lg:py-2"
                >
                  Login
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Shopping Horizontal Category Navigation Bar (Desktop >= md) */}
        <nav className="hidden border-t border-slate-100 bg-white md:block">
          <div className="no-scrollbar mx-auto flex max-w-[1440px] items-center gap-1 overflow-x-auto px-3 py-2 text-xs font-bold text-[#07165B] sm:px-6 lg:px-8">
            {SHOPPING_NAV_LINKS.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 transition hover:bg-[#E7F6FF] hover:text-[#0879E8]"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/shopping/seller/dashboard"
              className="ml-auto hidden shrink-0 whitespace-nowrap rounded-full bg-[#FFF2B8] px-3.5 py-1.5 font-extrabold text-[#07165B] transition hover:bg-[#FFD900] lg:inline-flex"
            >
              Seller Hub
            </Link>
          </div>
        </nav>

        {/* Delivery Location Modal */}
        {locationOpen && (
          <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#07165B]/45 p-4 pt-16 sm:items-center sm:pt-4">
            <div className="w-full max-w-sm rounded-[22px] border border-slate-200 bg-white p-5 text-[#07165B] shadow-2xl">
              <div className="flex items-center justify-between">
                <p className="text-sm font-extrabold">Choose Delivery Location</p>
                <button
                  type="button"
                  onClick={() => setLocationOpen(false)}
                  className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                  aria-label="Close delivery selector"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-xs text-slate-500">Select a city or enter your 6-digit Indian PIN code.</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {DELIVERY_PRESETS.map((p) => (
                  <button
                    key={p.pincode}
                    type="button"
                    onClick={() => selectLocation(`${p.city} ${p.pincode}`)}
                    className="rounded-xl border border-slate-200 px-2.5 py-2 text-left text-xs font-semibold hover:border-[#0879E8] hover:bg-[#E7F6FF]"
                  >
                    {p.city} ({p.pincode})
                  </button>
                ))}
              </div>
              <form onSubmit={handleCustomPin} className="mt-3 flex gap-2">
                <input
                  value={customPin}
                  onChange={(e) => setCustomPin(e.target.value)}
                  maxLength={6}
                  placeholder="Enter 6-digit PIN"
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#0879E8] focus:outline-none"
                />
                <button type="submit" className="shrink-0 rounded-xl bg-[#0879E8] px-4 py-2 text-xs font-bold text-white">
                  Apply
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Mobile / Tablet Slide-out Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden">
            <div className="flex h-full w-72 max-w-[85vw] flex-col overflow-y-auto bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
                <DealBayLogo size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl p-1 text-[#07165B] hover:bg-slate-100"
                  aria-label="Close navigation menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="border-b border-slate-100 bg-[#E7F6FF]/70 px-4 py-3 text-xs">
                {user ? (
                  <div>
                    <p className="font-extrabold text-[#07165B]">Hello, {user.full_name}</p>
                    <p className="truncate text-[11px] text-slate-600">{user.email}</p>
                  </div>
                ) : (
                  <Link
                    href={`/login?next=${encodeURIComponent(pathname || "/shopping")}`}
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex w-full items-center justify-center rounded-full bg-[#0879E8] py-2 font-bold text-white"
                  >
                    Sign In / Register DealBay Account
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setLocationOpen(true);
                  }}
                  className="mt-2.5 flex w-full items-center gap-1.5 rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#07165B] shadow-sm"
                >
                  <MapPin className="h-3.5 w-3.5 text-[#FF6500]" />
                  <span className="truncate">Delivering to: {locationLabel}</span>
                </button>
              </div>

              <div className="flex-1 space-y-4 p-4 text-xs">
                <div>
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Shop Departments</p>
                  <div className="grid grid-cols-1 gap-1">
                    {SHOPPING_NAV_LINKS.map((item) => (
                      <Link
                        key={item.label}
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className="rounded-xl px-3 py-2 font-bold text-[#07165B] hover:bg-[#E7F6FF] hover:text-[#0879E8]"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Your Store Tools</p>
                  <div className="space-y-1">
                    <Link href="/shopping/account/orders" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-2 rounded-xl bg-[#E7F6FF] px-3 py-2 font-bold text-[#07165B]">
                      <Package className="h-4 w-4 text-[#0879E8]" /> My Orders &amp; Track
                    </Link>
                    <Link href="/shopping/wishlist" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2 font-bold text-[#07165B] hover:bg-slate-50">
                      <Heart className="h-4 w-4 text-[#FF6500]" /> My Wishlist ({wishlistCount})
                    </Link>
                    <Link href="/shopping/seller/dashboard" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-2 rounded-xl bg-[#FFF2B8] px-3 py-2 font-bold text-[#07165B]">
                      <Store className="h-4 w-4 text-[#FF6500]" /> Seller Central
                    </Link>
                    <Link href="/" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-1.5 rounded-xl px-3 py-2 font-bold text-[#0879E8] hover:bg-[#E7F6FF]">
                      <ArrowLeft className="h-3.5 w-3.5" /> Back to Main DealBay
                    </Link>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex-1 bg-[#07165B]/45" onClick={() => setMobileMenuOpen(false)} />
          </div>
        )}
      </header>
    </>
  );
}
