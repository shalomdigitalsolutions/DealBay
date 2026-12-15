"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PauseCircle, PlayCircle, PlusCircle, Send, Upload } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatINR, INDIAN_CITIES, INDIAN_STATES, resolveMediaUrl } from "@/lib/utilities";
import { StatusBadge } from "@/components/common/StatusBadge";
import { SellerWorkspaceShell } from "@/modules/shopping/components/SellerWorkspaceShell";
import type { Product, ShoppingCategory } from "@/types/dealbay";

const DEFAULT_IMG = "/images/shopping/promotional/fallback-product.jpg";

export default function SellerProductsPage() {
  const { user } = useAuth();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState("");
  const [price, setPrice] = useState("1499");
  const [mrp, setMrp] = useState("1999");
  const [stock, setStock] = useState("20");
  const [city, setCity] = useState("Hyderabad");
  const [state, setState] = useState("Telangana");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState(DEFAULT_IMG);
  const [submitApproval, setSubmitApproval] = useState(true);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const { data: categories } = useQuery({
    queryKey: ["shopping-categories"],
    queryFn: () => api.get<ShoppingCategory[]>("/shopping/categories/", { skipAuth: true }),
  });

  const { data: myProducts, refetch } = useQuery({
    queryKey: ["seller-my-products", user?.id],
    queryFn: () => api.get<{ results: Product[] }>("/shopping/products/?mine=1&page_size=100"),
    enabled: Boolean(user),
  });

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await api.upload(file, "products", "image");
      setImageUrl(url);
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Image upload failed.");
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setBrand("");
    setPrice("1499");
    setMrp("1999");
    setStock("20");
    setDescription("");
    setImageUrl(DEFAULT_IMG);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    const catId = Number(category || categories?.[0]?.id || 1);
    const payload = {
      category: catId,
      title,
      brand,
      price,
      mrp,
      stock_quantity: Number(stock),
      city,
      state,
      description,
      image_urls: [imageUrl],
      submit_for_approval: submitApproval,
    };
    try {
      if (editingId) {
        await api.patch(`/shopping/products/${editingId}/`, payload);
        setMsg("Product updated! Key changes trigger moderation review.");
      } else {
        await api.post("/shopping/products/", payload);
        setMsg(submitApproval ? "Product submitted for admin approval!" : "Saved as Draft.");
      }
      resetForm();
      refetch();
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Failed to save product.");
    }
  };

  const handleSubmitForApproval = async (id: number) => {
    await api.post(`/shopping/products/${id}/submit/`);
    setMsg("Product submitted to DealBay moderation queue.");
    refetch();
  };

  const handleTogglePause = async (id: number) => {
    await api.post(`/shopping/products/${id}/toggle-pause/`);
    refetch();
  };

  const startEdit = (p: Product) => {
    setEditingId(p.id);
    setTitle(p.title);
    setBrand(p.brand);
    setCategory(String(p.category));
    setPrice(p.price);
    setMrp(p.mrp || p.price);
    setStock(String(p.stock_quantity));
    setCity(p.city);
    setState(p.state);
    setDescription(p.description);
    setImageUrl(p.primary_image || DEFAULT_IMG);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <SellerWorkspaceShell
      title="Seller Product & Inventory Manager"
      subtitle="Add, edit, pause, or track admin approval for your store products."
    >
      {msg && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}
      {err && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</div>}

      <form onSubmit={handleSave} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-[#123B63] sm:text-lg">
            <PlusCircle className="h-5 w-5 text-[#1769AA]" />
            {editingId ? `Editing Product #${editingId}` : "Add New Product"}
          </h2>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs font-bold text-slate-500 underline">
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Product Title"
            className="dealbay-input sm:col-span-2"
          />
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="dealbay-input">
            {categories?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Brand" className="dealbay-input" />
          <input
            required
            type="number"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="Selling Price (₹)"
            className="dealbay-input"
          />
          <input
            type="number"
            value={mrp}
            onChange={(e) => setMrp(e.target.value)}
            placeholder="MRP (₹)"
            className="dealbay-input"
          />
          <input
            required
            type="number"
            min={0}
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            placeholder="Stock Qty"
            className="dealbay-input"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <select value={city} onChange={(e) => setCity(e.target.value)} className="dealbay-input">
            {INDIAN_CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select value={state} onChange={(e) => setState(e.target.value)} className="dealbay-input">
            {INDIAN_STATES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#1769AA]/40 bg-[#EAF3FC]/40 px-3 py-2.5 text-xs font-bold text-[#1769AA] hover:bg-[#EAF3FC]">
            <Upload className="h-4 w-4 shrink-0" />
            <span>Upload Product Photo</span>
            <input type="file" accept="image/*" onChange={handleImageUpload} className="sr-only" />
          </label>
        </div>

        {imageUrl && (
          <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-2.5 text-xs text-slate-600">
            <img
              src={resolveMediaUrl(imageUrl, DEFAULT_IMG)}
              alt="Preview"
              onError={(e) => {
                e.currentTarget.src = DEFAULT_IMG;
              }}
              className="h-12 w-12 rounded-lg border border-slate-200 bg-white object-contain"
            />
            <span className="truncate">Selected image: {imageUrl}</span>
          </div>
        )}

        <textarea
          required
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Full product description..."
          className="dealbay-input"
        />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input type="checkbox" checked={submitApproval} onChange={(e) => setSubmitApproval(e.target.checked)} />
            <span>Submit immediately for admin approval (uncheck to save as Draft)</span>
          </label>
          <button type="submit" className="dealbay-btn-primary w-full sm:w-auto">
            <Send className="h-4 w-4" />
            {editingId ? "Update Product" : submitApproval ? "Create & Submit" : "Save Draft"}
          </button>
        </div>
      </form>

      {/* Product Inventory: Desktop Table + Mobile/Tablet Cards */}
      <div className="space-y-3">
        <h2 className="text-lg font-extrabold text-[#123B63]">My Inventory ({myProducts?.results?.length || 0})</h2>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm xl:block">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs uppercase text-slate-500">
                <th className="p-4">Product</th>
                <th className="p-4">Category</th>
                <th className="p-4">Price</th>
                <th className="p-4">Stock</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {myProducts?.results?.map((p) => (
                <tr key={p.id}>
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={resolveMediaUrl(p.primary_image, DEFAULT_IMG)}
                        alt={p.title}
                        onError={(e) => {
                          e.currentTarget.src = DEFAULT_IMG;
                        }}
                        className="h-12 w-12 shrink-0 rounded-lg border border-slate-100 bg-white object-contain"
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900">{p.title}</p>
                        {p.rejection_reason && (
                          <p className="text-xs font-semibold text-red-600">Reason: {p.rejection_reason}</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="p-4 text-xs text-slate-600">{p.category_name}</td>
                  <td className="p-4 font-bold text-[#123B63]">{formatINR(p.price)}</td>
                  <td className="p-4 text-xs">{p.stock_quantity}</td>
                  <td className="p-4">
                    <StatusBadge status={p.status} />
                  </td>
                  <td className="p-4 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-2">
                      <button type="button" onClick={() => startEdit(p)} className="dealbay-btn-secondary px-3 py-1.5 text-xs">
                        Edit
                      </button>
                      {["draft", "rejected", "changes_requested"].includes(p.status) && (
                        <button
                          type="button"
                          onClick={() => handleSubmitForApproval(p.id)}
                          className="dealbay-btn-primary px-3 py-1.5 text-xs"
                        >
                          Submit
                        </button>
                      )}
                      {["published", "paused"].includes(p.status) && (
                        <button
                          type="button"
                          onClick={() => handleTogglePause(p.id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {p.status === "published" ? (
                            <>
                              <PauseCircle className="h-3.5 w-3.5" /> Pause
                            </>
                          ) : (
                            <>
                              <PlayCircle className="h-3.5 w-3.5" /> Resume
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile / Tablet Inventory Cards */}
        <div className="space-y-3 xl:hidden">
          {myProducts?.results?.map((p) => (
            <div
              key={p.id}
              className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-4"
            >
              <div className="flex items-start gap-3">
                <img
                  src={resolveMediaUrl(p.primary_image, DEFAULT_IMG)}
                  alt={p.title}
                  onError={(e) => {
                    e.currentTarget.src = DEFAULT_IMG;
                  }}
                  className="h-16 w-16 shrink-0 rounded-xl border border-slate-100 bg-white object-contain"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{p.title}</h3>
                    <StatusBadge status={p.status} />
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {p.category_name} • {formatINR(p.price)} • Stock: {p.stock_quantity}
                  </p>
                  {p.rejection_reason && (
                    <p className="mt-1 text-xs font-semibold text-red-600">Rejection reason: {p.rejection_reason}</p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => startEdit(p)} className="dealbay-btn-secondary px-3 py-1.5 text-xs">
                  Edit
                </button>
                {["draft", "rejected", "changes_requested"].includes(p.status) && (
                  <button
                    type="button"
                    onClick={() => handleSubmitForApproval(p.id)}
                    className="dealbay-btn-primary px-3 py-1.5 text-xs"
                  >
                    Submit for Approval
                  </button>
                )}
                {["published", "paused"].includes(p.status) && (
                  <button
                    type="button"
                    onClick={() => handleTogglePause(p.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {p.status === "published" ? (
                      <>
                        <PauseCircle className="h-3.5 w-3.5" /> Pause
                      </>
                    ) : (
                      <>
                        <PlayCircle className="h-3.5 w-3.5" /> Resume
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </SellerWorkspaceShell>
  );
}
