"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Check, Heart, ShoppingCart, Star } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { addToGuestCart } from "@/lib/guestCart";
import { formatINR, resolveMediaUrl } from "@/lib/utilities";
import type { Product } from "@/types/dealbay";

export function ProductCard({ product }: { product: Product }) {
  const { user } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const FALLBACK_IMAGE = "/images/shopping/promotional/fallback-product.jpg";
  const resolvedInitial = resolveMediaUrl(product.primary_image, FALLBACK_IMAGE);
  const [imgSrc, setImgSrc] = useState(resolvedInitial);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [added, setAdded] = useState(false);
  const [wishlisted, setWishlisted] = useState(false);

  useEffect(() => {
    setImgSrc(resolvedInitial);
  }, [resolvedInitial]);

  useEffect(() => {
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth === 0) {
      setImgSrc(FALLBACK_IMAGE);
    }
  }, [imgSrc]);

  const mrpNum = product.mrp ? Number(product.mrp) : 0;
  const priceNum = Number(product.price);
  const discount =
    product.discount_percent ?? (mrpNum > priceNum ? Math.round(((mrpNum - priceNum) / mrpNum) * 100) : 0);

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (product.stock_quantity < 1) return;
    if (!user) {
      addToGuestCart(product, 1, "");
      setAdded(true);
      setTimeout(() => setAdded(false), 1600);
      return;
    }
    try {
      await api.post("/shopping/cart/items/", { product_id: product.id, quantity: 1 });
      await qc.invalidateQueries({ queryKey: ["cart-summary"] });
      await qc.invalidateQueries({ queryKey: ["shopping-cart"] });
      setAdded(true);
      setTimeout(() => setAdded(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/shopping/product/${product.slug}`)}`);
      return;
    }
    try {
      await api.post("/shopping/wishlist/", { product_id: product.id });
      setWishlisted(true);
      await qc.invalidateQueries({ queryKey: ["wishlist-summary"] });
    } catch {
      // ignore
    }
  };

  return (
    <article className="group flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-lg">
      <Link href={`/shopping/product/${product.slug || product.id}`} className="block min-w-0">
        <div className="relative aspect-square w-full overflow-hidden bg-slate-50">
          <img
            ref={imgRef}
            src={imgSrc}
            alt={product.title}
            width={400}
            height={400}
            loading="lazy"
            decoding="async"
            onError={() => {
              if (imgSrc !== FALLBACK_IMAGE) setImgSrc(FALLBACK_IMAGE);
            }}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />

          {discount >= 5 && (
            <span className="absolute left-2 top-2 rounded-md bg-[#F59E0B] px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950 shadow-sm sm:left-2.5 sm:top-2.5 sm:rounded-lg sm:px-2 sm:text-[11px]">
              {discount}% OFF
            </span>
          )}

          <button
            type="button"
            onClick={handleWishlist}
            aria-label="Add to wishlist"
            className={`absolute right-2 top-2 rounded-full p-1.5 shadow-sm transition sm:right-2.5 sm:top-2.5 sm:p-2 ${
              wishlisted
                ? "bg-rose-500 text-white"
                : "bg-white/95 text-slate-600 ring-1 ring-slate-200/70 hover:bg-rose-50 hover:text-rose-600"
            }`}
          >
            <Heart className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${wishlisted ? "fill-white" : ""}`} />
          </button>
        </div>

        <div className="border-t border-slate-100 p-2.5 sm:p-3.5">
          <div className="flex items-center justify-between gap-1.5 text-[10px] sm:text-[11px]">
            <span className="min-w-0 truncate font-semibold text-[#1769AA]">{product.brand || product.category_name}</span>
            <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-emerald-600 px-1.5 py-0.5 text-[9px] font-bold text-white sm:text-[10px]">
              {Number(product.rating_avg || 4.5).toFixed(1)} <Star className="h-2.5 w-2.5 fill-white" />
            </span>
          </div>

          <h3 className="mt-1 line-clamp-2 min-h-[34px] text-xs font-bold leading-snug text-[#202124] group-hover:text-[#1769AA] sm:mt-1.5 sm:min-h-[40px] sm:text-sm">
            {product.title}
          </h3>

          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 sm:mt-2 sm:gap-2">
            <span className="text-sm font-extrabold text-[#123B63] sm:text-lg">{formatINR(product.price)}</span>
            {mrpNum > priceNum && (
              <span className="text-[11px] text-slate-400 line-through sm:text-xs">{formatINR(product.mrp)}</span>
            )}
            {discount >= 5 && (
              <span className="text-[10px] font-bold text-emerald-700 sm:hidden">{discount}% off</span>
            )}
          </div>

          <div className="mt-1 flex items-center justify-between gap-1 text-[10px] text-slate-500 sm:mt-1.5 sm:text-[11px]">
            <span className="flex min-w-0 items-center gap-1 truncate">
              <span className="truncate">{product.seller_name}</span>
              {product.seller_verified && <BadgeCheck className="h-3 w-3 shrink-0 text-[#1769AA] sm:h-3.5 sm:w-3.5" />}
            </span>
            <span
              className={`shrink-0 font-semibold ${
                product.stock_quantity > 0 ? "text-emerald-700" : "text-red-600"
              }`}
            >
              {product.stock_quantity > 0 ? "In Stock" : "Out"}
            </span>
          </div>
        </div>
      </Link>

      <div className="border-t border-slate-100 px-2.5 py-2 sm:px-3.5 sm:py-2.5">
        <button
          type="button"
          onClick={handleAddToCart}
          disabled={product.stock_quantity < 1}
          className={`flex min-h-[34px] w-full items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-bold transition sm:gap-1.5 sm:py-2 sm:text-xs ${
            added
              ? "bg-emerald-600 text-white"
              : "bg-[#EAF3FC] text-[#1769AA] hover:bg-[#1769AA] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          }`}
        >
          {added ? (
            <>
              <Check className="h-3.5 w-3.5 shrink-0" /> Added
            </>
          ) : (
            <>
              <ShoppingCart className="h-3.5 w-3.5 shrink-0" /> Add to Cart
            </>
          )}
        </button>
      </div>
    </article>
  );
}
