"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ChevronDown,
  Heart,
  Home,
  LayoutGrid,
  LogOut,
  MapPin,
  Menu,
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

  // Merge guest cart into authenticated cart upon login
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

  const cartCount = user ? cartData?.item_count ?? 0 : guestCount;
  const wishlistCount = user ? wishlistData?.results?.length ?? 0 : 0;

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
      <header className="sticky top-0 z-40 shadow-sm">
        {/* Top Information Bar */}
        <div className="bg-[#123B63] text-[11px] text-blue-100">
          <div className="mx-auto flex min-h-[32px] max-w-[1440px] items-center justify-between gap-2 px-3 py-1 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <span className="truncate font-bold text-white">DealBay Shopping</span>
              <span className="hidden text-blue-300 sm:inline">•</span>
              <span className="hidden sm:inline">Delivering across India</span>
              <Link
                href="/"
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-blue-100 transition hover:bg-white/20 hover:text-white sm:px-2.5"
              >
                <ArrowLeft className="h-3 w-3" />
                <span className="hidden min-[380px]:inline">Back to DealBay</span>
                <span className="min-[380px]:hidden">DealBay</span>
              </Link>
            </div>

            <div className="flex shrink-0 items-center gap-3 md:gap-4">
              {/* Compact Location trigger for Tablet & Mobile */}
              <button
                type="button"
                onClick={() => setLocationOpen((o) => !o)}
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-300 hover:text-amber-200 xl:hidden"
                aria-label="Change delivery location"
              >
                <MapPin className="h-3 w-3 shrink-0" />
                <span className="max-w-[96px] truncate sm:max-w-[130px]">{locationLabel}</span>
              </button>

              <div className="hidden items-center gap-4 md:flex">
                <Link href="/help" className="hover:text-white">
                  Help Center
                </Link>
                <Link href="/shopping/account/orders" className="hover:text-white">
                  Track Order
                </Link>
                <Link href="/contact" className="hidden lg:inline hover:text-white">
                  Customer Support
                </Link>
                <Link href="/shopping/seller" className="font-semibold text-amber-300 hover:text-amber-200">
                  Sell on DealBay
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Main Shopping Header */}
        <div className="bg-[#1769AA] text-white">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2.5 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3 lg:flex-nowrap lg:px-8">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="Open shopping categories menu"
                className="shrink-0 rounded-lg p-1.5 text-white hover:bg-white/10 lg:hidden"
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>

              <Link href="/shopping" className="flex min-w-0 items-center gap-2">
                <div className="shrink-0 rounded-xl bg-white px-2 py-1 shadow-sm sm:px-2.5">
                  <img
                    src="/images/dealbay-logo.png"
                    alt="DealBay India"
                    className="h-7 w-auto sm:h-9"
                  />
                </div>
                <span className="hidden rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-950 shadow-sm min-[400px]:inline-flex">
                  Shopping
                </span>
              </Link>

              {/* Delivery Location Selector (Desktop xl+) */}
              <div className="relative hidden xl:block">
                <button
                  type="button"
                  onClick={() => setLocationOpen((o) => !o)}
                  className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-left text-xs hover:bg-white/15"
                >
                  <MapPin className="h-4 w-4 shrink-0 text-amber-300" />
                  <div>
                    <span className="block text-[10px] text-blue-100">Deliver to</span>
                    <span className="font-bold text-white">{locationLabel}</span>
                  </div>
                </button>
              </div>
            </div>

            {/* Flexible Product Search Bar */}
            <form onSubmit={handleSearch} className="order-last w-full lg:order-none lg:mx-2 lg:flex-1 lg:max-w-2xl">
              <div className="flex w-full overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-white/20">
                <select
                  aria-label="Search category"
                  value={searchCat}
                  onChange={(e) => setSearchCat(e.target.value)}
                  className="hidden border-r border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 focus:outline-none sm:block"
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
                  placeholder="Search smartphones, sarees, laptops..."
                  className="min-w-0 flex-1 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none sm:px-3.5 sm:py-2.5 sm:text-sm"
                />
                <button
                  type="submit"
                  aria-label="Search products"
                  className="flex shrink-0 items-center gap-1.5 bg-[#F59E0B] px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-400 sm:px-4 sm:text-sm"
                >
                  <Search className="h-4 w-4" />
                  <span className="hidden sm:inline">Search</span>
                </button>
              </div>
            </form>

            {/* Right Actions: Wishlist, Cart, Account */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
              <Link
                href="/shopping/wishlist"
                className="relative flex items-center gap-1.5 rounded-xl bg-white/10 p-2 text-xs font-semibold text-white hover:bg-white/20 sm:px-2.5 sm:py-2"
                title="My Wishlist"
                aria-label="My Wishlist"
              >
                <Heart className="h-4 w-4" />
                <span className="hidden md:inline">Wishlist</span>
                {wishlistCount > 0 && (
                  <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-extrabold text-slate-950">
                    {wishlistCount}
                  </span>
                )}
              </Link>

              <Link
                href="/shopping/cart"
                className="relative flex items-center gap-1 rounded-xl bg-white/10 px-2 py-1.5 text-xs font-semibold text-white hover:bg-white/20 sm:gap-1.5 sm:px-3 sm:py-2"
                title="Shopping Cart"
                aria-label="Shopping Cart"
              >
                <ShoppingCart className="h-4 w-4" />
                <span className="hidden md:inline">Cart</span>
                <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-400 px-1 text-[11px] font-extrabold text-slate-950">
                  {cartCount}
                </span>
              </Link>

              {user ? (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setAccountOpen((o) => !o)}
                    className="flex items-center gap-1 rounded-xl bg-white px-2 py-1.5 text-xs font-bold text-[#123B63] shadow-sm hover:bg-blue-50 sm:gap-1.5 sm:px-3 sm:py-2"
                    aria-label="Shopping account menu"
                  >
                    <User className="h-4 w-4 text-[#1769AA]" />
                    <span className="hidden max-w-[90px] truncate md:inline">{user.full_name.split(" ")[0]}</span>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>

                  {accountOpen && (
                    <div
                      onMouseLeave={() => setAccountOpen(false)}
                      className="absolute right-0 top-11 z-50 w-60 rounded-2xl border border-slate-200 bg-white p-2 text-slate-800 shadow-2xl"
                    >
                      <div className="border-b border-slate-100 px-3 py-2">
                        <p className="truncate text-sm font-bold text-[#123B63]">{user.full_name}</p>
                        <p className="truncate text-[11px] text-slate-500">{user.email}</p>
                      </div>
                      <Link href="/shopping/account/orders" onClick={() => setAccountOpen(false)} className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-[#1769AA]">
                        <Package className="h-4 w-4" /> My Shopping Orders
                      </Link>
                      <Link href="/shopping/wishlist" onClick={() => setAccountOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-[#1769AA]">
                        <Heart className="h-4 w-4" /> My Wishlist
                      </Link>
                      <Link href="/shopping/account/addresses" onClick={() => setAccountOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-[#1769AA]">
                        <MapPin className="h-4 w-4" /> Shopping Addresses
                      </Link>
                      <Link href="/shopping/account/reviews" onClick={() => setAccountOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-[#1769AA]">
                        <ShoppingBag className="h-4 w-4" /> My Reviews &amp; Returns
                      </Link>
                      <Link href="/shopping/seller/dashboard" onClick={() => setAccountOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#1769AA] hover:bg-blue-50">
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
                  className="rounded-xl bg-white px-2.5 py-1.5 text-xs font-bold text-[#123B63] shadow-sm hover:bg-blue-50 sm:px-3.5 sm:py-2"
                >
                  Login
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Shopping Horizontal Category Navigation Bar */}
        <nav className="border-b border-slate-200 bg-white">
          <div className="no-scrollbar mx-auto flex max-w-[1440px] items-center gap-1 overflow-x-auto px-3 py-2 text-xs font-semibold text-slate-700 sm:px-6 lg:px-8">
            {SHOPPING_NAV_LINKS.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 transition hover:bg-[#EAF3FC] hover:text-[#1769AA] sm:px-3"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/shopping/seller/dashboard"
              className="ml-auto hidden shrink-0 whitespace-nowrap rounded-lg bg-[#EAF3FC] px-3 py-1.5 font-bold text-[#1769AA] hover:bg-[#1769AA] hover:text-white lg:inline-flex"
            >
              Seller Hub
            </Link>
          </div>
        </nav>

        {/* Shared Delivery Location Modal/Popover */}
        {locationOpen && (
          <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 p-4 pt-16 sm:items-center sm:pt-4">
            <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 text-slate-800 shadow-2xl">
              <div className="flex items-center justify-between">
                <p className="text-sm font-extrabold text-[#123B63]">Choose Delivery Location</p>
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
                    className="rounded-xl border border-slate-200 px-2.5 py-2 text-left text-xs font-medium hover:border-[#1769AA] hover:bg-blue-50"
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
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#1769AA] focus:outline-none"
                />
                <button type="submit" className="shrink-0 rounded-xl bg-[#1769AA] px-4 py-2 text-xs font-bold text-white">
                  Apply
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Mobile / Tablet Slide-out Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="flex h-full w-72 max-w-[85vw] flex-col overflow-y-auto bg-white shadow-2xl">
              <div className="flex items-center justify-between bg-[#123B63] px-4 py-3 text-white">
                <div className="flex items-center gap-2">
                  <div className="rounded-lg bg-white px-2 py-0.5">
                    <img src="/images/dealbay-logo.png" alt="DealBay India" className="h-6 w-auto" />
                  </div>
                  <span className="text-xs font-extrabold uppercase tracking-wide text-amber-300">Shopping</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1 text-blue-100 hover:bg-white/10"
                  aria-label="Close navigation menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="border-b border-slate-100 bg-[#EAF3FC]/70 px-4 py-3 text-xs">
                {user ? (
                  <div>
                    <p className="font-extrabold text-[#123B63]">Hello, {user.full_name}</p>
                    <p className="truncate text-[11px] text-slate-600">{user.email}</p>
                  </div>
                ) : (
                  <Link
                    href={`/login?next=${encodeURIComponent(pathname || "/shopping")}`}
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex w-full items-center justify-center rounded-xl bg-[#1769AA] py-2 font-bold text-white"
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
                  className="mt-2.5 flex w-full items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#123B63] shadow-sm"
                >
                  <MapPin className="h-3.5 w-3.5 text-[#1769AA]" />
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
                        className="rounded-xl px-3 py-2 font-semibold text-slate-700 hover:bg-[#EAF3FC] hover:text-[#1769AA]"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Your Store Tools</p>
                  <div className="space-y-1">
                    <Link
                      href="/shopping/account/orders"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-2 rounded-xl bg-blue-50 px-3 py-2 font-semibold text-[#1769AA]"
                    >
                      <Package className="h-4 w-4" /> My Orders &amp; Track
                    </Link>
                    <Link
                      href="/shopping/wishlist"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Heart className="h-4 w-4" /> My Wishlist ({wishlistCount})
                    </Link>
                    <Link
                      href="/shopping/seller/dashboard"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 font-semibold text-amber-900"
                    >
                      <Store className="h-4 w-4" /> Seller Central
                    </Link>
                    <Link
                      href="/shopping/seller"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Sell on DealBay
                    </Link>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <div className="space-y-1 text-slate-600">
                    <Link href="/help" onClick={() => setMobileMenuOpen(false)} className="block rounded-lg px-3 py-1.5 hover:bg-slate-50">
                      Help Center
                    </Link>
                    <Link href="/contact" onClick={() => setMobileMenuOpen(false)} className="block rounded-lg px-3 py-1.5 hover:bg-slate-50">
                      Customer Support
                    </Link>
                    <Link href="/" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold text-[#1769AA] hover:bg-blue-50">
                      <ArrowLeft className="h-3.5 w-3.5" /> Back to Main DealBay
                    </Link>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex-1 bg-slate-900/50" onClick={() => setMobileMenuOpen(false)} />
          </div>
        )}
      </header>

      {/* Mobile Bottom Shopping Nav */}
      <div className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white/95 py-1 text-[10px] font-semibold text-slate-600 shadow-[0_-4px_16px_rgba(15,23,42,0.08)] backdrop-blur md:hidden">
        <Link
          href="/shopping"
          className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 ${
            pathname === "/shopping" ? "text-[#1769AA]" : "hover:text-[#1769AA]"
          }`}
        >
          <Home className="h-4 w-4" />
          <span>Home</span>
        </Link>
        <Link
          href="/shopping/categories"
          className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 ${
            pathname?.startsWith("/shopping/categories") ? "text-[#1769AA]" : "hover:text-[#1769AA]"
          }`}
        >
          <LayoutGrid className="h-4 w-4" />
          <span>Categories</span>
        </Link>
        <Link
          href="/shopping/products"
          className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 ${
            pathname?.startsWith("/shopping/products") ? "text-[#1769AA]" : "hover:text-[#1769AA]"
          }`}
        >
          <Search className="h-4 w-4" />
          <span>Shop</span>
        </Link>
        <Link
          href="/shopping/cart"
          className={`relative flex min-h-[46px] flex-col items-center justify-center gap-0.5 ${
            pathname?.startsWith("/shopping/cart") ? "text-[#1769AA]" : "hover:text-[#1769AA]"
          }`}
        >
          <ShoppingCart className="h-4 w-4" />
          <span>Cart ({cartCount})</span>
        </Link>
        <Link
          href="/shopping/account/orders"
          className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 ${
            pathname?.startsWith("/shopping/account") ? "text-[#1769AA]" : "hover:text-[#1769AA]"
          }`}
        >
          <User className="h-4 w-4" />
          <span>Account</span>
        </Link>
      </div>
    </>
  );
}
