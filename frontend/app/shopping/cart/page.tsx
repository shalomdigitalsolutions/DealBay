"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, ShieldCheck, ShoppingCart, Tag, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { GuestCartItem, getGuestCart, updateGuestCartQty } from "@/lib/guestCart";
import { formatINR, resolveMediaUrl } from "@/lib/utilities";
import type { Product } from "@/types/dealbay";

interface CartResponse {
  id: number;
  subtotal: string;
  mrp_total: string;
  total_savings: string;
  item_count: number;
  items: { id: number; product: Product; selected_variant: string; quantity: number; line_total: string }[];
}

export default function CartPage() {
  const { user } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();

  const [guestItems, setGuestItems] = useState<GuestCartItem[]>([]);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount_amount: string } | null>(null);
  const [couponMsg, setCouponMsg] = useState("");

  useEffect(() => {
    const sync = () => setGuestItems(getGuestCart());
    sync();
    window.addEventListener("dealbay-guest-cart-updated", sync);
    return () => window.removeEventListener("dealbay-guest-cart-updated", sync);
  }, []);

  const { data: cart, isLoading, refetch } = useQuery({
    queryKey: ["shopping-cart", user?.id],
    queryFn: () => api.get<CartResponse>("/shopping/cart/"),
    enabled: Boolean(user),
  });

  const { data: savedLater, refetch: refetchSaved } = useQuery({
    queryKey: ["shopping-saved-later", user?.id],
    queryFn: () =>
      api.get<{ results: { id: number; product: Product; selected_variant: string }[] }>(
        "/shopping/cart/saved-for-later/"
      ),
    enabled: Boolean(user),
  });

  const updateAuthQty = async (itemId: number, quantity: number) => {
    await api.patch(`/shopping/cart/items/${itemId}/`, { quantity });
    await refetch();
    await qc.invalidateQueries({ queryKey: ["cart-summary"] });
  };

  const removeAuthItem = async (itemId: number) => {
    await api.delete(`/shopping/cart/items/${itemId}/`);
    await refetch();
    await qc.invalidateQueries({ queryKey: ["cart-summary"] });
  };

  const saveForLater = async (itemId: number) => {
    await api.post("/shopping/cart/saved-for-later/", { cart_item_id: itemId });
    await refetch();
    await refetchSaved();
    await qc.invalidateQueries({ queryKey: ["cart-summary"] });
  };

  const moveToCart = async (savedId: number) => {
    await api.post("/shopping/cart/saved-for-later/", { move_to_cart_id: savedId });
    await refetch();
    await refetchSaved();
    await qc.invalidateQueries({ queryKey: ["cart-summary"] });
  };

  const subtotalNum = user
    ? Number(cart?.subtotal || 0)
    : guestItems.reduce((acc, it) => acc + Number(it.product.price) * it.quantity, 0);

  const deliveryFee = subtotalNum === 0 ? 0 : subtotalNum >= 999 ? 0 : 49;
  const discountNum = appliedCoupon ? Number(appliedCoupon.discount_amount) : 0;
  const finalAmount = Math.max(0, subtotalNum - discountNum + deliveryFee);

  const applyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponMsg("");
    try {
      const res = await api.post<{ code: string; discount_amount: string }>(
        "/shopping/coupons/validate/",
        { code: couponInput, subtotal: String(subtotalNum) },
        { skipAuth: true }
      );
      setAppliedCoupon(res);
      setCouponMsg(`Coupon ${res.code} applied (-${formatINR(res.discount_amount)})!`);
    } catch (e2: unknown) {
      setAppliedCoupon(null);
      setCouponMsg(e2 instanceof Error ? e2.message : "Invalid coupon code.");
    }
  };

  const activeItems = user ? cart?.items || [] : guestItems;

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-6 pb-20 sm:px-6 sm:py-8 md:pb-8 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-extrabold text-[#123B63] sm:text-2xl">Shopping Cart</h1>
        <Link href="/shopping/products" className="text-xs font-bold text-[#1769AA] hover:underline sm:text-sm">
          Continue Shopping →
        </Link>
      </div>

      {!user && guestItems.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blue-200 bg-[#EAF3FC] p-4 text-xs text-[#123B63]">
          <span>
            You are browsing with a temporary guest cart. Log in during checkout to sync and merge these items to your
            account.
          </span>
          <Link href="/login?next=/shopping/cart" className="font-bold underline">
            Sign in now
          </Link>
        </div>
      )}

      {user && isLoading ? (
        <p className="mt-6 text-sm text-slate-500">Loading cart...</p>
      ) : activeItems.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-12 text-center shadow-sm">
          <ShoppingCart className="mx-auto h-12 w-12 text-slate-300" />
          <p className="mt-3 text-lg font-bold text-[#123B63]">Your Shopping Cart is Empty</p>
          <p className="mt-1 text-sm text-slate-500">Discover electronics, handlooms, fashion &amp; daily essentials.</p>
          <Link href="/shopping/products" className="dealbay-btn-primary mt-5">
            Explore Products
          </Link>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-6 sm:mt-6 lg:grid-cols-12 lg:gap-8">
          {/* Cart Items */}
          <div className="space-y-4 lg:col-span-8">
            {user
              ? cart?.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:flex-row sm:items-center sm:gap-4 sm:p-4"
                  >
                    <div className="flex items-start gap-3 sm:flex-1 sm:items-center">
                      <img
                        src={resolveMediaUrl(item.product.primary_image, "/images/shopping/promotional/fallback-product.jpg")}
                        alt={item.product.title}
                        onError={(e) => {
                          e.currentTarget.src = "/images/shopping/promotional/fallback-product.jpg";
                        }}
                        className="h-20 w-20 shrink-0 rounded-xl border border-slate-100 bg-white object-contain sm:h-24 sm:w-24"
                      />
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/shopping/product/${item.product.slug || item.product.id}`}
                          className="line-clamp-2 text-sm font-bold text-slate-900 hover:text-[#1769AA] sm:text-base"
                        >
                          {item.product.title}
                        </Link>
                        {item.selected_variant && (
                          <p className="mt-0.5 truncate text-xs text-slate-500">Variant: {item.selected_variant}</p>
                        )}
                        <p className="truncate text-xs text-slate-500">Seller: {item.product.seller_name}</p>
                        <p className="mt-1 text-sm font-extrabold text-[#123B63] sm:text-base">
                          {formatINR(item.product.price)}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 sm:justify-end sm:border-none sm:pt-0">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateAuthQty(item.id, item.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-sm font-bold"
                        >
                          -
                        </button>
                        <span className="w-7 text-center text-sm font-bold">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateAuthQty(item.id, item.quantity + 1)}
                          aria-label="Increase quantity"
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-sm font-bold"
                        >
                          +
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => saveForLater(item.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                        >
                          <Bookmark className="h-3.5 w-3.5" /> Save for Later
                        </button>
                        <button
                          type="button"
                          onClick={() => removeAuthItem(item.id)}
                          aria-label="Remove item"
                          className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              : guestItems.map((item) => (
                  <div
                    key={`${item.product_id}-${item.selected_variant}`}
                    className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:flex-row sm:items-center sm:gap-4 sm:p-4"
                  >
                    <div className="flex items-start gap-3 sm:flex-1 sm:items-center">
                      <img
                        src={resolveMediaUrl(item.product.primary_image, "/images/shopping/promotional/fallback-product.jpg")}
                        alt={item.product.title}
                        onError={(e) => {
                          e.currentTarget.src = "/images/shopping/promotional/fallback-product.jpg";
                        }}
                        className="h-20 w-20 shrink-0 rounded-xl border border-slate-100 bg-white object-contain sm:h-24 sm:w-24"
                      />
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/shopping/product/${item.product.slug || item.product.id}`}
                          className="line-clamp-2 text-sm font-bold text-slate-900 hover:text-[#1769AA] sm:text-base"
                        >
                          {item.product.title}
                        </Link>
                        {item.selected_variant && (
                          <p className="mt-0.5 truncate text-xs text-slate-500">Variant: {item.selected_variant}</p>
                        )}
                        <p className="mt-1 text-sm font-extrabold text-[#123B63] sm:text-base">
                          {formatINR(item.product.price)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 sm:justify-end sm:border-none sm:pt-0">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateGuestCartQty(item.product_id, item.selected_variant, item.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-sm font-bold"
                        >
                          -
                        </button>
                        <span className="w-7 text-center text-sm font-bold">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateGuestCartQty(item.product_id, item.selected_variant, item.quantity + 1)}
                          aria-label="Increase quantity"
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-sm font-bold"
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => updateGuestCartQty(item.product_id, item.selected_variant, 0)}
                        aria-label="Remove item"
                        className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}

            {/* Saved For Later */}
            {user && savedLater && savedLater.results.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-base font-extrabold text-[#123B63]">Saved for Later ({savedLater.results.length})</h2>
                <div className="mt-3 space-y-3">
                  {savedLater.results.map((s) => (
                    <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={resolveMediaUrl(s.product.primary_image, "/images/shopping/promotional/fallback-product.jpg")}
                          alt={s.product.title}
                          onError={(e) => {
                            e.currentTarget.src = "/images/shopping/promotional/fallback-product.jpg";
                          }}
                          className="h-14 w-14 rounded-lg bg-slate-50 object-cover"
                        />
                        <div>
                          <p className="text-sm font-bold text-slate-900">{s.product.title}</p>
                          <p className="text-xs font-bold text-[#1769AA]">{formatINR(s.product.price)}</p>
                        </div>
                      </div>
                      <button type="button" onClick={() => moveToCart(s.id)} className="dealbay-btn-secondary px-3 py-1.5 text-xs">
                        Move to Cart
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Summary & Coupon */}
          <div className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 lg:sticky lg:top-32 lg:col-span-4">
            <h2 className="text-lg font-extrabold text-[#123B63]">Price Details</h2>

            <form onSubmit={applyCoupon} className="flex gap-2">
              <div className="relative min-w-0 flex-1">
                <Tag className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Coupon (DEALBAY10)"
                  className="dealbay-input min-w-0 pl-8 text-xs uppercase"
                />
              </div>
              <button type="submit" className="dealbay-btn-secondary shrink-0 px-3.5 text-xs sm:px-4">
                Apply
              </button>
            </form>
            {couponMsg && <p className="text-xs font-semibold text-[#1769AA]">{couponMsg}</p>}

            <div className="space-y-2.5 border-y border-slate-100 py-4 text-sm">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-semibold">{formatINR(subtotalNum)}</span>
              </div>
              {discountNum > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Coupon Discount ({appliedCoupon?.code})</span>
                  <span className="font-semibold">- {formatINR(discountNum)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Delivery Charges</span>
                <span className={deliveryFee === 0 ? "font-bold text-emerald-700" : "font-semibold"}>
                  {deliveryFee === 0 ? "FREE" : formatINR(deliveryFee)}
                </span>
              </div>
            </div>

            <div className="flex justify-between text-lg font-extrabold text-[#123B63]">
              <span>Total Amount</span>
              <span>{formatINR(finalAmount)}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                const couponParam = appliedCoupon ? `?coupon=${encodeURIComponent(appliedCoupon.code)}` : "";
                if (!user) {
                  router.push(`/login?next=${encodeURIComponent(`/shopping/checkout${couponParam}`)}`);
                  return;
                }
                router.push(`/shopping/checkout${couponParam}`);
              }}
              className="dealbay-btn-primary w-full py-3"
            >
              Proceed to Checkout
            </button>

            <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
              <ShieldCheck className="h-4 w-4 text-emerald-600" /> Safe &amp; Secure Payments via Razorpay
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
