"use client";

import React from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, ShoppingCart, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatINR, resolveMediaUrl } from "@/lib/utilities";
import type { Product } from "@/types/dealbay";

export default function ShoppingWishlistPage() {
  const { user, loading } = useAuth();
  const qc = useQueryClient();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["shopping-wishlist", user?.id],
    queryFn: () => api.get<{ results: { id: number; product: Product }[] }>("/shopping/wishlist/"),
    enabled: Boolean(user),
  });

  const removeWishlist = async (productId: number) => {
    await api.delete(`/shopping/wishlist/${productId}/`);
    await refetch();
    await qc.invalidateQueries({ queryKey: ["wishlist-summary"] });
  };

  const moveToCart = async (productId: number) => {
    await api.post("/shopping/cart/items/", { product_id: productId, quantity: 1 });
    await removeWishlist(productId);
    await qc.invalidateQueries({ queryKey: ["cart-summary"] });
  };

  if (!loading && !user) {
    return (
      <div className="mx-auto max-w-md px-4 py-14 text-center">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <Heart className="mx-auto h-10 w-10 text-rose-500" />
          <h1 className="mt-3 text-xl font-extrabold text-[#123B63]">Sign in to View Your Wishlist</h1>
          <Link href="/login?next=/shopping/wishlist" className="dealbay-btn-primary mt-5">
            Login with DealBay Account
          </Link>
        </div>
      </div>
    );
  }

  const items = data?.results || [];

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-6 sm:px-6 sm:py-8 lg:px-8">
      <h1 className="text-xl font-extrabold text-[#123B63] sm:text-2xl">My Shopping Wishlist ({items.length})</h1>
      {isLoading ? (
        <p className="mt-6 text-sm text-slate-500">Loading wishlist...</p>
      ) : items.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 text-center sm:p-10">
          <p className="font-semibold text-slate-700">Your wishlist is empty.</p>
          <Link href="/shopping/products" className="dealbay-btn-primary mt-4">
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-6 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 min-[1440px]:grid-cols-5">
          {items.map((w) => (
            <div key={w.id} className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm sm:p-4">
              <Link href={`/shopping/product/${w.product.slug || w.product.id}`} className="min-w-0">
                <img
                  src={resolveMediaUrl(w.product.primary_image, "/images/shopping/promotional/fallback-product.jpg")}
                  alt={w.product.title}
                  onError={(e) => {
                    e.currentTarget.src = "/images/shopping/promotional/fallback-product.jpg";
                  }}
                  className="aspect-square w-full rounded-xl bg-white object-contain"
                />
                <h2 className="mt-2.5 line-clamp-2 text-xs font-bold text-slate-900 sm:mt-3 sm:text-sm">
                  {w.product.title}
                </h2>
                <p className="mt-1 text-sm font-extrabold text-[#123B63] sm:text-base">{formatINR(w.product.price)}</p>
              </Link>
              <div className="mt-3 flex gap-1.5 sm:mt-4 sm:gap-2">
                <button type="button" onClick={() => moveToCart(w.product.id)} className="dealbay-btn-primary flex-1 px-2 py-2 text-[11px] sm:text-xs">
                  <ShoppingCart className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">Move to Cart</span>
                </button>
                <button
                  type="button"
                  onClick={() => removeWishlist(w.product.id)}
                  className="rounded-xl border border-slate-200 p-2 text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
