"use client";

import React, { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpDown, Filter, Search, SlidersHorizontal, X } from "lucide-react";
import {
  DEMO_SHOPPING_CATEGORIES,
  DEMO_SHOPPING_SELLERS,
  filterStaticShoppingProducts,
} from "@/data/demo/shopping";
import { api } from "@/lib/api";
import { USE_STATIC_DATA } from "@/lib/config";
import { INDIAN_CITIES } from "@/lib/utilities";
import { ShoppingProductCard } from "@/modules/shopping/components/ShoppingProductCard";
import type { Product, ShoppingCategory, ShoppingSeller } from "@/types/dealbay";

export function ShoppingCatalogClient({ initialCategory = "" }: { initialCategory?: string }) {
  const sp = useSearchParams();
  const [search, setSearch] = useState(sp.get("search") || "");
  const [category, setCategory] = useState(sp.get("category") || initialCategory);
  const [brand, setBrand] = useState(sp.get("brand") || "");
  const [city, setCity] = useState(sp.get("city") || "");
  const [seller, setSeller] = useState(sp.get("seller") || "");
  const [minPrice, setMinPrice] = useState(sp.get("min_price") || "");
  const [maxPrice, setMaxPrice] = useState(sp.get("max_price") || "");
  const [minDiscount, setMinDiscount] = useState(sp.get("min_discount") || "");
  const [minRating, setMinRating] = useState(sp.get("min_rating") || "");
  const [inStock, setInStock] = useState(false);
  const [isDeal, setIsDeal] = useState(sp.get("is_deal") === "1");
  const [isHandloom, setIsHandloom] = useState(sp.get("is_handloom") === "1");
  const [sort, setSort] = useState(sp.get("sort") || "newest");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const staticFilteredProducts = filterStaticShoppingProducts({
    search,
    category,
    brand,
    city,
    seller,
    minPrice: Number(minPrice || 0),
    maxPrice: Number(maxPrice || 0),
    minDiscount: Number(minDiscount || 0),
    minRating: Number(minRating || 0),
    inStock,
    isDeal,
    isHandloom,
    sort,
  });

  const { data: apiCategories } = useQuery({
    queryKey: ["shopping-categories"],
    queryFn: () => api.get<ShoppingCategory[]>("/shopping/categories/", { skipAuth: true }),
    enabled: !USE_STATIC_DATA,
    initialData: DEMO_SHOPPING_CATEGORIES,
  });

  const { data: apiSellersRes } = useQuery({
    queryKey: ["shopping-sellers-list"],
    queryFn: () => api.get<{ results: ShoppingSeller[] }>("/shopping/sellers/", { skipAuth: true }),
    enabled: !USE_STATIC_DATA,
    initialData: { results: DEMO_SHOPPING_SELLERS },
  });

  const categories =
    USE_STATIC_DATA || !apiCategories || apiCategories.length === 0 ? DEMO_SHOPPING_CATEGORIES : apiCategories;
  const sellersRes =
    USE_STATIC_DATA || !apiSellersRes?.results?.length
      ? { results: DEMO_SHOPPING_SELLERS }
      : apiSellersRes;

  const qs = new URLSearchParams();
  qs.set("page_size", "40");
  if (search) qs.set("search", search);
  if (category) qs.set("category", category);
  if (brand) qs.set("brand", brand);
  if (city) qs.set("city", city);
  if (seller) qs.set("seller", seller);
  if (minPrice) qs.set("min_price", minPrice);
  if (maxPrice) qs.set("max_price", maxPrice);
  if (minDiscount) qs.set("min_discount", minDiscount);
  if (minRating) qs.set("min_rating", minRating);
  if (inStock) qs.set("in_stock", "1");
  if (isDeal) qs.set("is_deal", "1");
  if (isHandloom) qs.set("is_handloom", "1");
  if (sort) qs.set("sort", sort);

  const { data: apiProductsRes, isLoading } = useQuery({
    queryKey: [
      "shopping-products-catalog",
      search,
      category,
      brand,
      city,
      seller,
      minPrice,
      maxPrice,
      minDiscount,
      minRating,
      inStock,
      isDeal,
      isHandloom,
      sort,
    ],
    queryFn: () =>
      api.get<{ results: Product[]; count: number }>(`/shopping/products/?${qs.toString()}`, { skipAuth: true }),
    enabled: !USE_STATIC_DATA,
    initialData: { results: staticFilteredProducts, count: staticFilteredProducts.length },
  });

  const productsRes = USE_STATIC_DATA
    ? { results: staticFilteredProducts, count: staticFilteredProducts.length }
    : apiProductsRes?.results && apiProductsRes.results.length > 0
      ? apiProductsRes
      : { results: staticFilteredProducts, count: staticFilteredProducts.length };

  const clearAll = () => {
    setSearch("");
    setCategory("");
    setBrand("");
    setCity("");
    setSeller("");
    setMinPrice("");
    setMaxPrice("");
    setMinDiscount("");
    setMinRating("");
    setInStock(false);
    setIsDeal(false);
    setIsHandloom(false);
    setSort("newest");
  };

  const activeFilterCount = [
    search,
    category,
    brand,
    city,
    seller,
    minPrice,
    maxPrice,
    minDiscount,
    minRating,
    inStock ? "1" : "",
    isDeal ? "1" : "",
    isHandloom ? "1" : "",
  ].filter(Boolean).length;

  const products = productsRes?.results || [];

  const filterPanel = (
    <div className="space-y-4 text-sm sm:space-y-5">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <span className="flex items-center gap-1.5 font-extrabold text-[#123B63]">
          <SlidersHorizontal className="h-4 w-4 text-[#1769AA]" /> Filters
        </span>
        <button type="button" onClick={clearAll} className="text-xs font-bold text-[#1769AA] hover:underline">
          Clear All
        </button>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-bold uppercase text-slate-600">Search</label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Keyword or brand..."
            className="dealbay-input pl-8 text-xs"
          />
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-bold uppercase text-slate-600">Category</label>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="dealbay-input text-xs">
          <option value="">All Categories</option>
          {categories?.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-bold uppercase text-slate-600">Brand</label>
        <input
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
          placeholder="e.g. AeroPulse, SoundCraft"
          className="dealbay-input text-xs"
        />
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-bold uppercase text-slate-600">Price Range (INR)</label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="Min ₹"
            className="dealbay-input min-w-0 text-xs"
          />
          <input
            type="number"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="Max ₹"
            className="dealbay-input min-w-0 text-xs"
          />
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-bold uppercase text-slate-600">Discount</label>
        <select value={minDiscount} onChange={(e) => setMinDiscount(e.target.value)} className="dealbay-input text-xs">
          <option value="">Any Discount</option>
          <option value="10">10% or more</option>
          <option value="20">20% or more</option>
          <option value="30">30% or more</option>
          <option value="40">40% or more</option>
        </select>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-bold uppercase text-slate-600">Customer Rating</label>
        <select value={minRating} onChange={(e) => setMinRating(e.target.value)} className="dealbay-input text-xs">
          <option value="">All Ratings</option>
          <option value="4.5">4.5 ★ &amp; above</option>
          <option value="4">4.0 ★ &amp; above</option>
          <option value="3">3.0 ★ &amp; above</option>
        </select>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-bold uppercase text-slate-600">Seller Location</label>
        <select value={city} onChange={(e) => setCity(e.target.value)} className="dealbay-input text-xs">
          <option value="">All Indian Cities</option>
          {INDIAN_CITIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-bold uppercase text-slate-600">Verified Seller</label>
        <select value={seller} onChange={(e) => setSeller(e.target.value)} className="dealbay-input text-xs">
          <option value="">All Sellers</option>
          {sellersRes?.results?.map((s) => (
            <option key={s.id} value={s.slug}>
              {s.store_name}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2 pt-1 text-xs font-medium text-slate-700">
        <label className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" checked={inStock} onChange={(e) => setInStock(e.target.checked)} />
          <span>Exclude Out of Stock</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" checked={isDeal} onChange={(e) => setIsDeal(e.target.checked)} />
          <span>Deals of the Day Only</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" checked={isHandloom} onChange={(e) => setIsHandloom(e.target.checked)} />
          <span>Indian Handloom &amp; Local</span>
        </label>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-5 sm:px-6 sm:py-6 lg:px-8">
      {/* Top Toolbar */}
      <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-3.5 py-3 shadow-sm sm:mb-5 sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <div className="min-w-0">
          <h1 className="truncate text-base font-extrabold text-[#123B63] sm:text-xl">
            {category ? `${category.replace(/-/g, " ").toUpperCase()} Store` : "All Shopping Products"}
          </h1>
          <p className="text-[11px] text-slate-500 sm:text-xs">
            Showing {products.length} {productsRes?.count ? `of ${productsRes.count}` : ""} verified products
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 sm:flex-none lg:hidden"
          >
            <Filter className="h-3.5 w-3.5 text-[#1769AA]" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-[#1769AA] px-1.5 py-0.5 text-[10px] font-bold text-white">
                {activeFilterCount}
              </span>
            )}
          </button>

          <div className="flex flex-1 items-center gap-1.5 sm:flex-none">
            <ArrowUpDown className="hidden h-4 w-4 shrink-0 text-slate-400 sm:block" />
            <select
              aria-label="Sort products"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 focus:border-[#1769AA] focus:outline-none sm:w-auto"
            >
              <option value="newest">Newest First</option>
              <option value="popularity">Popularity</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:col-span-3 xl:col-span-2 lg:block">
          <div className="sticky top-36 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm xl:p-5">
            {filterPanel}
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9 xl:col-span-10">
          {!USE_STATIC_DATA && isLoading && products.length === 0 ? (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 min-[1440px]:grid-cols-5 sm:gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-64 animate-pulse rounded-2xl bg-slate-200 sm:h-72" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-12">
              <Filter className="mx-auto h-10 w-10 text-slate-400" />
              <p className="mt-3 text-base font-bold text-[#123B63]">No products match your selected filters</p>
              <p className="mt-1 text-xs text-slate-500">Try clearing some filters or searching a broader term.</p>
              <button type="button" onClick={clearAll} className="dealbay-btn-primary mt-4 text-xs">
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 min-[1440px]:grid-cols-5 sm:gap-4">
              {products.map((p) => (
                <ShoppingProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile & Tablet Slide-Out Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex bg-slate-900/50 lg:hidden">
          <div className="flex h-full w-80 max-w-[85vw] flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <span className="font-extrabold text-[#123B63]">Refine Results</span>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{filterPanel}</div>
            <div className="grid grid-cols-2 gap-2.5 border-t border-slate-100 bg-white p-4">
              <button
                type="button"
                onClick={clearAll}
                className="rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Clear All
              </button>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="dealbay-btn-primary py-2.5 text-xs"
              >
                Show ({products.length})
              </button>
            </div>
          </div>
          <div className="flex-1" onClick={() => setMobileFiltersOpen(false)} />
        </div>
      )}
    </div>
  );
}
