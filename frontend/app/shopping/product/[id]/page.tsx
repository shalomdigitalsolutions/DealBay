"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Heart,
  MapPin,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  Star,
  Truck,
  Zap,
} from "lucide-react";
import {
  DEMO_SHOPPING_PRODUCTS_30,
  filterStaticShoppingProducts,
  findStaticShoppingProduct,
} from "@/data/demo/shopping";
import { api } from "@/lib/api";
import { USE_STATIC_DATA } from "@/lib/config";
import { useAuth } from "@/lib/auth";
import { addToGuestCart } from "@/lib/guestCart";
import { formatINR, resolveMediaUrl } from "@/lib/utilities";
import { ShoppingProductCard } from "@/modules/shopping/components/ShoppingProductCard";
import type { Product } from "@/types/dealbay";

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { user } = useAuth();

  const [selectedImage, setSelectedImage] = useState("");
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [qty, setQty] = useState(1);
  const [pincode, setPincode] = useState("500081");
  const [pinResult, setPinResult] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewComment, setReviewComment] = useState("");

  const staticProduct = findStaticShoppingProduct(id || "") || DEMO_SHOPPING_PRODUCTS_30[0];

  const { data: apiProduct, isLoading } = useQuery({
    queryKey: ["shopping-product-detail", id],
    queryFn: () => api.get<Product>(`/shopping/products/${encodeURIComponent(id)}/`, { skipAuth: true }),
    enabled: !USE_STATIC_DATA,
    initialData: staticProduct,
  });

  const product = USE_STATIC_DATA ? staticProduct : apiProduct || staticProduct;

  useEffect(() => {
    if (!product) return;
    setSelectedImage(resolveMediaUrl(product.primary_image, "/images/shopping/promotional/fallback-product.jpg"));
    if (product.variants?.length) {
      const defaults: Record<string, string> = {};
      product.variants.forEach((v) => {
        if (v.options?.length) defaults[v.name] = v.options[0];
      });
      setSelectedVariants(defaults);
    }
  }, [product]);

  const { data: reviewsRes, refetch: refetchReviews } = useQuery({
    queryKey: ["product-reviews", product?.id],
    queryFn: () =>
      api.get<{
        results: { id: number; user_name: string; rating: number; title: string; comment: string; created_at: string }[];
      }>(`/shopping/products/${product?.id}/reviews/`, { skipAuth: true }),
    enabled: Boolean(product?.id),
  });

  const { data: apiRelatedRes } = useQuery({
    queryKey: ["related-products", product?.category_slug],
    queryFn: () =>
      api.get<{ results: Product[] }>(
        `/shopping/products/?category=${encodeURIComponent(product?.category_slug || "")}&page_size=5`,
        { skipAuth: true }
      ),
    enabled: !USE_STATIC_DATA && Boolean(product?.category_slug),
  });
  const relatedRes = USE_STATIC_DATA
    ? { results: filterStaticShoppingProducts({ category: product?.category_slug || "" }).slice(0, 5) }
    : apiRelatedRes?.results?.length
      ? apiRelatedRes
      : { results: filterStaticShoppingProducts({ category: product?.category_slug || "" }).slice(0, 5) };

  const variantLabel = Object.entries(selectedVariants)
    .map(([k, v]) => `${k}: ${v}`)
    .join(", ");

  const handleCheckPincode = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinResult("");
    try {
      const res = await api.get<{ message: string; cod_eligible: boolean }>(
        `/shopping/pincode/${encodeURIComponent(pincode)}/`,
        { skipAuth: true }
      );
      setPinResult(`${res.message} Pay on Delivery & UPI eligible.`);
    } catch (e2: unknown) {
      setPinResult(e2 instanceof Error ? e2.message : "Invalid 6-digit PIN code.");
    }
  };

  const handleAddToCart = async (goCheckout = false) => {
    if (!product) return;
    setErr("");
    setMsg("");
    if (!user) {
      addToGuestCart(product, qty, variantLabel);
      if (goCheckout) {
        router.push("/login?next=/shopping/checkout");
      } else {
        setMsg("Added to your cart! Log in anytime to sync across devices.");
      }
      return;
    }
    try {
      await api.post("/shopping/cart/items/", {
        product_id: product.id,
        quantity: qty,
        selected_variant: variantLabel,
      });
      await qc.invalidateQueries({ queryKey: ["cart-summary"] });
      await qc.invalidateQueries({ queryKey: ["shopping-cart"] });
      if (goCheckout) {
        router.push("/shopping/checkout");
      } else {
        setMsg("Added to cart! Ready when you are.");
      }
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Could not add to cart.");
    }
  };

  const handleWishlist = async () => {
    if (!product) return;
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/shopping/product/${product.slug || product.id}`)}`);
      return;
    }
    setErr("");
    setMsg("");
    try {
      await api.post("/shopping/wishlist/", { product_id: product.id });
      await qc.invalidateQueries({ queryKey: ["wishlist-summary"] });
      setMsg("Saved to your Shopping Wishlist.");
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Could not save to wishlist.");
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/shopping/product/${product.slug || product.id}`)}`);
      return;
    }
    setErr("");
    setMsg("");
    try {
      await api.post(`/shopping/products/${product.id}/reviews/`, {
        rating,
        title: reviewTitle,
        comment: reviewComment,
      });
      setReviewTitle("");
      setReviewComment("");
      setMsg("Thank you! Your verified review has been published.");
      refetchReviews();
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Unable to submit review.");
    }
  };

  if (!USE_STATIC_DATA && isLoading && !product) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-500 sm:px-6 lg:px-8">
        Loading product details...
      </div>
    );
  }
  if (!product) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 text-center sm:px-6 lg:px-8">
        <p className="text-lg font-bold text-[#123B63]">Product not found</p>
        <Link href="/shopping/products" className="dealbay-btn-primary mt-4">
          Browse Catalog
        </Link>
      </div>
    );
  }

  const gallery = product.images?.length
    ? product.images.map((im) => resolveMediaUrl(im.image_url, "/images/shopping/promotional/fallback-product.jpg"))
    : [resolveMediaUrl(product.primary_image, "/images/shopping/promotional/fallback-product.jpg")];

  const mrpNum = product.mrp ? Number(product.mrp) : 0;
  const priceNum = Number(product.price);
  const discount =
    product.discount_percent ?? (mrpNum > priceNum ? Math.round(((mrpNum - priceNum) / mrpNum) * 100) : 0);
  const related = (relatedRes?.results || []).filter((r) => r.id !== product.id).slice(0, 4);

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-5 pb-20 sm:px-6 sm:py-6 md:pb-8 lg:px-8">
      {/* Breadcrumb */}
      <nav className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        <Link href="/shopping" className="font-semibold text-[#1769AA] hover:underline">
          Shopping
        </Link>
        <span>/</span>
        <Link href={`/shopping/products?category=${product.category_slug}`} className="text-[#1769AA] hover:underline">
          {product.category_name}
        </Link>
        <span>/</span>
        <span className="max-w-[200px] truncate font-medium text-slate-700 sm:max-w-md">{product.title}</span>
      </nav>

      {/* Main Split Card */}
      <div className="grid grid-cols-1 gap-6 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:gap-8 sm:rounded-3xl sm:p-6 lg:grid-cols-12 lg:p-7">
        {/* Left: Swipeable Gallery + Zoom */}
        <div className="min-w-0 lg:col-span-5">
          <div
            onClick={() => setZoomed((z) => !z)}
            onTouchStart={(e) => setTouchStartX(e.changedTouches[0].clientX)}
            onTouchEnd={(e) => {
              if (touchStartX === null || gallery.length < 2) return;
              const delta = e.changedTouches[0].clientX - touchStartX;
              if (Math.abs(delta) > 40) {
                const cur = Math.max(0, gallery.indexOf(selectedImage || gallery[0]));
                const nextIdx = delta < 0 ? (cur + 1) % gallery.length : (cur - 1 + gallery.length) % gallery.length;
                setSelectedImage(gallery[nextIdx]);
              }
              setTouchStartX(null);
            }}
            title="Click to toggle zoom"
            className="relative cursor-zoom-in overflow-hidden rounded-2xl border border-slate-100 bg-white"
          >
            <img
              src={selectedImage || gallery[0]}
              alt={product.title}
              onError={() => setSelectedImage("/images/shopping/promotional/fallback-product.jpg")}
              className={`aspect-square w-full object-contain transition-transform duration-300 ${
                zoomed ? "scale-125" : "hover:scale-105"
              }`}
            />
            {discount >= 5 && (
              <span className="absolute left-3 top-3 rounded-lg bg-[#F59E0B] px-2.5 py-1 text-xs font-extrabold text-slate-950">
                SAVE {discount}%
              </span>
            )}
            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous image"
                  onClick={(e) => {
                    e.stopPropagation();
                    const cur = Math.max(0, gallery.indexOf(selectedImage || gallery[0]));
                    setSelectedImage(gallery[(cur - 1 + gallery.length) % gallery.length]);
                  }}
                  className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-white/85 p-1.5 text-slate-700 shadow md:hidden"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next image"
                  onClick={(e) => {
                    e.stopPropagation();
                    const cur = Math.max(0, gallery.indexOf(selectedImage || gallery[0]));
                    setSelectedImage(gallery[(cur + 1) % gallery.length]);
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-white/85 p-1.5 text-slate-700 shadow md:hidden"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>

          <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto pb-1">
            {gallery.map((imgUrl, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSelectedImage(imgUrl)}
                className={`h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 bg-white transition sm:h-16 sm:w-16 ${
                  (selectedImage || gallery[0]) === imgUrl
                    ? "border-[#1769AA]"
                    : "border-slate-200 hover:border-blue-300"
                }`}
              >
                <img src={imgUrl} alt={`${product.title} thumbnail ${idx + 1}`} className="h-full w-full object-contain" />
              </button>
            ))}
          </div>
        </div>

        {/* Right: Product Info, Variants, PIN Check, CTAs */}
        <div className="min-w-0 space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-2">
            {product.brand && (
              <span className="rounded-full bg-[#EAF3FC] px-3 py-1 text-xs font-bold text-[#1769AA]">
                {product.brand}
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white">
              {Number(product.rating_avg || 4.5).toFixed(1)} <Star className="h-3 w-3 fill-white" /> ({product.review_count}{" "}
              reviews)
            </span>
            {product.stock_quantity > 0 ? (
              <span className="text-xs font-bold text-emerald-700">
                In Stock ({product.stock_quantity} available)
              </span>
            ) : (
              <span className="text-xs font-bold text-red-600">Out of Stock</span>
            )}
          </div>

          <h1 className="text-xl font-extrabold leading-tight text-[#123B63] sm:text-3xl">{product.title}</h1>

          <div className="flex flex-wrap items-baseline gap-2.5 border-y border-slate-100 py-3 sm:gap-3">
            <span className="text-2xl font-extrabold text-[#123B63] sm:text-3xl">{formatINR(product.price)}</span>
            {mrpNum > priceNum && (
              <>
                <span className="text-base text-slate-400 line-through">{formatINR(product.mrp)}</span>
                <span className="rounded-lg bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                  {discount}% off (You save {formatINR(mrpNum - priceNum)})
                </span>
              </>
            )}
            <p className="w-full text-[11px] text-slate-500">Inclusive of all taxes • GST invoice available</p>
          </div>

          {/* Variants */}
          {product.variants && product.variants.length > 0 && (
            <div className="space-y-3">
              {product.variants.map((v) => (
                <div key={v.name}>
                  <p className="mb-1.5 text-xs font-bold uppercase text-slate-600">
                    {v.name}: <span className="text-[#123B63]">{selectedVariants[v.name]}</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {v.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setSelectedVariants((p) => ({ ...p, [v.name]: opt }))}
                        className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition ${
                          selectedVariants[v.name] === opt
                            ? "border-[#1769AA] bg-[#EAF3FC] text-[#123B63]"
                            : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Quantity & Action Buttons */}
          <div className="grid grid-cols-2 gap-2.5 pt-1 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
            <div className="col-span-2 flex w-fit items-center rounded-xl border border-slate-200 bg-white sm:col-span-1">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="px-3.5 py-2 text-sm font-bold text-slate-700"
              >
                -
              </button>
              <span className="w-8 text-center text-sm font-bold">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(Math.max(1, product.stock_quantity), q + 1))}
                className="px-3.5 py-2 text-sm font-bold text-slate-700"
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleAddToCart(false)}
              disabled={product.stock_quantity < 1}
              className="dealbay-btn-primary px-4 py-3 text-xs sm:px-6 sm:text-sm"
            >
              <ShoppingCart className="h-4 w-4" /> Add to Cart
            </button>

            <button
              type="button"
              onClick={() => handleAddToCart(true)}
              disabled={product.stock_quantity < 1}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-3 text-xs font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-400 disabled:opacity-50 sm:px-6 sm:text-sm"
            >
              <Zap className="h-4 w-4" /> Buy Now
            </button>

            <button type="button" onClick={handleWishlist} className="dealbay-btn-secondary col-span-2 py-3 text-xs sm:col-span-1 sm:text-sm">
              <Heart className="h-4 w-4" /> Wishlist
            </button>
          </div>

          {msg && (
            <div className="flex items-center justify-between rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
              <span>{msg}</span>
              <Link href="/shopping/cart" className="underline">
                View Cart →
              </Link>
            </div>
          )}
          {err && <div className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">{err}</div>}

          {/* Delivery PIN Code Checker */}
          <div className="rounded-2xl border border-slate-200 bg-[#F5F7FA] p-4">
            <form onSubmit={handleCheckPincode} className="flex flex-wrap items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-[#1769AA]" />
              <span className="text-xs font-bold text-[#123B63]">Check Delivery:</span>
              <input
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                maxLength={6}
                placeholder="6-digit PIN"
                className="min-w-[110px] flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-[#1769AA] focus:outline-none sm:w-36 sm:flex-none"
              />
              <button type="submit" className="shrink-0 rounded-lg bg-[#1769AA] px-3 py-1.5 text-xs font-bold text-white">
                Check
              </button>
            </form>
            {pinResult && (
              <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" /> {pinResult}
              </p>
            )}
            <div className="mt-3 grid grid-cols-1 gap-2 text-xs text-slate-600 sm:grid-cols-3">
              <span className="flex items-center gap-1.5"><Truck className="h-4 w-4 text-[#1769AA]" /> Free shipping ₹999+</span>
              <span className="flex items-center gap-1.5"><RotateCcw className="h-4 w-4 text-[#1769AA]" /> {product.return_days ?? 7}-Day Easy Returns</span>
              <span className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-[#1769AA]" /> Razorpay Buyer Protection</span>
            </div>
          </div>

          {/* Seller Box */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4 text-sm">
            <div>
              <p className="flex items-center gap-1.5 font-bold text-[#123B63]">
                Sold by {product.seller_name}
                {product.seller_verified && <BadgeCheck className="h-4 w-4 text-[#1769AA]" />}
              </p>
              <p className="text-xs text-slate-500">Dispatched from {product.city}, {product.state}</p>
            </div>
            <Link href={`/shopping/products?seller=${product.seller_slug}`} className="text-xs font-bold text-[#1769AA] hover:underline">
              Visit Seller Store →
            </Link>
          </div>
        </div>
      </div>

      {/* Description & Specifications */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
          <h2 className="text-lg font-extrabold text-[#123B63]">Product Description</h2>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">{product.description}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
          <h2 className="text-lg font-extrabold text-[#123B63]">Specifications</h2>
          {product.specifications && Object.keys(product.specifications).length > 0 ? (
            <dl className="mt-3 divide-y divide-slate-100 text-sm">
              {Object.entries(product.specifications).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-2">
                  <dt className="shrink-0 font-semibold text-slate-500">{k}</dt>
                  <dd className="min-w-0 break-words text-right font-semibold text-slate-900">{v}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-3 text-sm text-slate-500">Standard Indian retail specification and manufacturer warranty.</p>
          )}
        </div>
      </div>

      {/* Reviews */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
          <h2 className="text-lg font-extrabold text-[#123B63]">Customer Reviews ({reviewsRes?.results?.length || 0})</h2>
          <div className="mt-4 space-y-4">
            {reviewsRes?.results?.length ? (
              reviewsRes.results.map((r) => (
                <div key={r.id} className="border-b border-slate-100 pb-3 last:border-none">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{r.user_name}</span>
                    <span className="rounded bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white">{r.rating} ★</span>
                  </div>
                  {r.title && <p className="mt-1 text-sm font-semibold text-slate-800">{r.title}</p>}
                  <p className="mt-1 text-sm text-slate-600">{r.comment}</p>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No reviews yet. Verified buyers can review this item after purchase.</p>
            )}
          </div>
        </div>

        <form onSubmit={handleReviewSubmit} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
          <h3 className="text-lg font-extrabold text-[#123B63]">Write a Verified Review</h3>
          <select value={rating} onChange={(e) => setRating(Number(e.target.value))} className="dealbay-input">
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>{n} Stars</option>
            ))}
          </select>
          <input value={reviewTitle} onChange={(e) => setReviewTitle(e.target.value)} placeholder="Review title" className="dealbay-input" />
          <textarea required rows={3} value={reviewComment} onChange={(e) => setReviewComment(e.target.value)} placeholder="Share your feedback..." className="dealbay-input" />
          <button type="submit" className="dealbay-btn-primary w-full">Submit Review</button>
        </form>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-extrabold text-[#123B63] sm:text-xl">Similar Products You May Like</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 min-[1440px]:grid-cols-5 sm:gap-4">
            {related.map((rp) => (
              <ShoppingProductCard key={rp.id} product={rp} />
            ))}
          </div>
        </section>
      )}

      {/* Sticky Mobile Bottom Purchase Bar */}
      <div className="fixed bottom-[54px] left-0 right-0 z-30 flex items-center justify-between gap-2 border-t border-slate-200 bg-white/95 px-3 py-2 shadow-[0_-4px_12px_rgba(15,23,42,0.08)] backdrop-blur md:hidden">
        <div className="min-w-0">
          <p className="text-sm font-extrabold text-[#123B63]">{formatINR(product.price)}</p>
          <p className="truncate text-[10px] text-emerald-700">
            {product.stock_quantity > 0 ? "In Stock" : "Out of Stock"}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => handleAddToCart(false)}
            disabled={product.stock_quantity < 1}
            className="rounded-xl bg-[#EAF3FC] px-3 py-2 text-xs font-bold text-[#1769AA] disabled:opacity-50"
          >
            Add to Cart
          </button>
          <button
            type="button"
            onClick={() => handleAddToCart(true)}
            disabled={product.stock_quantity < 1}
            className="rounded-xl bg-[#F59E0B] px-3.5 py-2 text-xs font-extrabold text-slate-950 disabled:opacity-50"
          >
            Buy Now
          </button>
        </div>
      </div>
    </div>
  );
}
