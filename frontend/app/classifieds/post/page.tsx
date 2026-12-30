"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  ImagePlus,
  MapPin,
  Phone,
  PlusCircle,
  ShieldCheck,
  Tag,
  X,
} from "lucide-react";
import { CLASSIFIED_CATEGORIES, CLASSIFIED_CONDITIONS } from "@/data/demo/classifieds";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { USE_STATIC_DATA } from "@/lib/config";
import { INDIAN_CITIES, INDIAN_STATES } from "@/lib/utilities";
import type { ClassifiedAd, ClassifiedCategory, ClassifiedCondition } from "@/types/dealbay";

function compressImageToDataUrl(file: File, maxDim = 900, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => reject(new Error("Could not read image."));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("Could not load file."));
    reader.readAsDataURL(file);
  });
}

export default function PostClassifiedAdPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("1");
  const [condition, setCondition] = useState<ClassifiedCondition>("like_new");
  const [price, setPrice] = useState("");
  const [isNegotiable, setIsNegotiable] = useState(true);
  const [description, setDescription] = useState("");
  const [area, setArea] = useState("");
  const [city, setCity] = useState(user?.profile?.city || "Hyderabad");
  const [state, setState] = useState(user?.profile?.state || "Telangana");
  const [sellerName, setSellerName] = useState(user?.full_name || "");
  const [contactNumber, setContactNumber] = useState(user?.mobile || "");
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [createdAd, setCreatedAd] = useState<ClassifiedAd | null>(null);

  const { data: categories = CLASSIFIED_CATEGORIES } = useQuery({
    queryKey: ["classified-categories"],
    queryFn: () => api.get<ClassifiedCategory[]>("/classifieds/categories/", { skipAuth: true }),
    initialData: CLASSIFIED_CATEGORIES,
  });

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setErrorMsg("");

    const remaining = Math.max(0, 5 - images.length);
    if (remaining === 0) {
      setErrorMsg("You can upload up to 5 images per ad.");
      return;
    }

    setUploading(true);
    try {
      const nextUrls: string[] = [];
      for (const file of files.slice(0, remaining)) {
        if (!file.type.startsWith("image/")) {
          setErrorMsg("Please upload valid image files (JPG, PNG, or WebP).");
          continue;
        }
        if (file.size > 10 * 1024 * 1024) {
          setErrorMsg("Each image must be smaller than 10 MB.");
          continue;
        }
        if (USE_STATIC_DATA) {
          const dataUrl = await compressImageToDataUrl(file);
          nextUrls.push(dataUrl);
        } else {
          const uploadedUrl = await api.upload(file, "classifieds", "image");
          nextUrls.push(uploadedUrl);
        }
      }
      setImages((prev) => [...prev, ...nextUrls]);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Image upload failed. Please try again.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const removeImage = (idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    const cleanPhone = contactNumber.replace(/\D/g, "");
    if (title.trim().length < 5) {
      setErrorMsg("Please enter a clear product name (at least 5 characters).");
      return;
    }
    if (description.trim().length < 15) {
      setErrorMsg("Please add a brief description (at least 15 characters).");
      return;
    }
    if (price === "" || Number(price) < 0 || Number.isNaN(Number(price))) {
      setErrorMsg("Please enter a valid price (enter 0 if giving away for free).");
      return;
    }
    if (cleanPhone.length !== 10) {
      setErrorMsg("Please enter a valid 10-digit Indian contact number.");
      return;
    }

    if (!USE_STATIC_DATA && !user) {
      router.push("/login?next=/classifieds/post");
      return;
    }

    const fullLocation = area.trim() ? `${area.trim()}, ${city}` : city;

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        category: Number(categoryId),
        condition,
        price: Number(price).toFixed(2),
        is_negotiable: isNegotiable,
        description: description.trim(),
        location: fullLocation,
        city,
        state,
        seller_name: sellerName.trim() || user?.full_name || "DealBay Seller",
        seller_phone: cleanPhone,
        images,
      };
      const result = await api.post<ClassifiedAd>("/classifieds/ads/", payload);
      await queryClient.invalidateQueries({ queryKey: ["classified-ads"] });
      setCreatedAd(result);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to publish your ad. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (createdAd) {
    return (
      <div className="min-h-screen bg-[#F7F9FC] py-12">
        <div className="dealbay-container max-w-2xl">
          <div className="rounded-[26px] border border-emerald-200 bg-white p-8 text-center shadow-[0_8px_28px_rgba(7,22,91,0.08)]">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h1 className="mt-4 text-2xl font-black text-[#07165B]">
              Your Classified Ad Is Live!
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              <strong>{createdAd.title}</strong> is now visible to buyers on DealBay Classifieds Marketplace.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link href={`/classifieds/${createdAd.slug || createdAd.id}`} className="dealbay-btn-primary">
                View Your Ad
              </Link>
              <Link href="/classifieds" className="dealbay-btn-secondary bg-white">
                Browse All Ads
              </Link>
              <button
                type="button"
                onClick={() => {
                  setCreatedAd(null);
                  setTitle("");
                  setPrice("");
                  setDescription("");
                  setArea("");
                  setImages([]);
                }}
                className="dealbay-btn-orange"
              >
                <PlusCircle className="h-4 w-4" /> Post Another Ad
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F9FC] pb-14 pt-6 sm:pt-8">
      <div className="dealbay-container max-w-3xl">
        <Link
          href="/classifieds"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0879E8] hover:underline sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Classifieds Marketplace
        </Link>

        <div className="mt-4 overflow-hidden rounded-[26px] border border-slate-200 bg-white shadow-[0_8px_28px_rgba(7,22,91,0.06)]">
          {/* Header Banner */}
          <div className="bg-gradient-to-r from-[#07165B] via-[#0879E8] to-[#0B8DF5] px-6 py-6 text-white sm:px-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFD900] px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#07165B]">
              <Tag className="h-3.5 w-3.5" /> Free Listing
            </span>
            <h1 className="mt-2.5 text-2xl font-black sm:text-3xl">Post Your Free Classified Ad</h1>
            <p className="mt-1 text-xs text-blue-100 sm:text-sm">
              Sell new or used items quickly. Buyers can call, message, or contact you directly on WhatsApp.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6 p-6 sm:p-8">
            {!user && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#BAE0FF] bg-[#EFF8FF] px-4 py-3 text-xs text-[#07165B]">
                <span className="font-semibold">
                  {USE_STATIC_DATA
                    ? "Sign in with your DealBay account to attach verified seller status, or post directly in demo mode."
                    : "Please sign in with your DealBay account to publish your classified ad."}
                </span>
                <Link
                  href="/login?next=/classifieds/post"
                  className="rounded-full bg-[#0879E8] px-3.5 py-1.5 font-bold text-white hover:bg-[#07165B]"
                >
                  Login / Register
                </Link>
              </div>
            )}

            {errorMsg && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                {errorMsg}
              </div>
            )}

            {/* Product Details */}
            <div className="space-y-4">
              <h2 className="text-base font-extrabold text-[#07165B]">1. Product Details</h2>

              <div>
                <label htmlFor="ad-title" className="mb-1.5 block text-xs font-extrabold text-[#07165B]">
                  Product Name / Ad Title *
                </label>
                <input
                  id="ad-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., iPhone 15 128GB Blue — Like New with Box"
                  className="dealbay-input"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ad-category" className="mb-1.5 block text-xs font-extrabold text-[#07165B]">
                    Category *
                  </label>
                  <select
                    id="ad-category"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="dealbay-input"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="ad-condition" className="mb-1.5 block text-xs font-extrabold text-[#07165B]">
                    Condition *
                  </label>
                  <select
                    id="ad-condition"
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as ClassifiedCondition)}
                    className="dealbay-input"
                  >
                    {CLASSIFIED_CONDITIONS.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ad-price" className="mb-1.5 block text-xs font-extrabold text-[#07165B]">
                    Price (₹ INR) *
                  </label>
                  <input
                    id="ad-price"
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="e.g., 14500 (0 for Free)"
                    className="dealbay-input"
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-[#F7FBFF] px-4 py-2.5 text-sm font-bold text-[#07165B]">
                  <input
                    type="checkbox"
                    checked={isNegotiable}
                    onChange={(e) => setIsNegotiable(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#0879E8]"
                  />
                  Price is Negotiable
                </label>
              </div>

              <div>
                <label htmlFor="ad-description" className="mb-1.5 block text-xs font-extrabold text-[#07165B]">
                  Description *
                </label>
                <textarea
                  id="ad-description"
                  rows={4}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Include brand, model, age, condition, accessories included, and reason for selling..."
                  className="dealbay-input"
                />
              </div>
            </div>

            {/* Image Upload */}
            <div className="space-y-3 border-t border-slate-100 pt-5">
              <h2 className="text-base font-extrabold text-[#07165B]">
                2. Upload Photos <span className="text-xs font-medium text-slate-500">(Up to 5 images)</span>
              </h2>

              <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                {images.map((url, idx) => (
                  <div
                    key={idx}
                    className="group relative aspect-square overflow-hidden rounded-2xl border border-slate-200 bg-slate-50"
                  >
                    <img src={url} alt={`Uploaded preview ${idx + 1}`} className="h-full w-full object-cover" />
                    {idx === 0 && (
                      <span className="absolute bottom-1 left-1 rounded-full bg-[#07165B]/85 px-2 py-0.5 text-[9px] font-bold text-white">
                        Cover
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeImage(idx)}
                      aria-label={`Remove image ${idx + 1}`}
                      className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-white shadow transition hover:bg-red-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}

                {images.length < 5 && (
                  <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#0879E8]/40 bg-[#EFF8FF]/60 p-2 text-center text-[#0879E8] transition hover:border-[#0879E8] hover:bg-[#E7F6FF]">
                    <ImagePlus className="h-6 w-6" />
                    <span className="mt-1 text-[10px] font-extrabold">
                      {uploading ? "Uploading..." : "Add Photo"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={uploading}
                      onChange={handleImageChange}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                Listings with clear, real photos get up to 4x more buyer enquiries.
              </p>
            </div>

            {/* Location & Contact Info */}
            <div className="space-y-4 border-t border-slate-100 pt-5">
              <h2 className="text-base font-extrabold text-[#07165B]">3. Location &amp; Contact Information</h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="ad-area" className="mb-1.5 flex items-center gap-1 text-xs font-extrabold text-[#07165B]">
                    <MapPin className="h-3.5 w-3.5 text-[#FF6500]" /> Area / Locality
                  </label>
                  <input
                    id="ad-area"
                    type="text"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="e.g., Madhapur"
                    className="dealbay-input"
                  />
                </div>
                <div>
                  <label htmlFor="ad-city" className="mb-1.5 block text-xs font-extrabold text-[#07165B]">
                    City *
                  </label>
                  <select id="ad-city" value={city} onChange={(e) => setCity(e.target.value)} className="dealbay-input">
                    {INDIAN_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ad-state" className="mb-1.5 block text-xs font-extrabold text-[#07165B]">
                    State *
                  </label>
                  <select id="ad-state" value={state} onChange={(e) => setState(e.target.value)} className="dealbay-input">
                    {INDIAN_STATES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ad-seller-name" className="mb-1.5 block text-xs font-extrabold text-[#07165B]">
                    Your Name *
                  </label>
                  <input
                    id="ad-seller-name"
                    type="text"
                    required
                    value={sellerName}
                    onChange={(e) => setSellerName(e.target.value)}
                    placeholder="e.g., Rahul Sharma"
                    className="dealbay-input"
                  />
                </div>
                <div>
                  <label htmlFor="ad-phone" className="mb-1.5 flex items-center gap-1 text-xs font-extrabold text-[#07165B]">
                    <Phone className="h-3.5 w-3.5 text-[#0879E8]" /> Contact / WhatsApp Number *
                  </label>
                  <input
                    id="ad-phone"
                    type="tel"
                    required
                    maxLength={10}
                    value={contactNumber}
                    onChange={(e) => setContactNumber(e.target.value.replace(/\D/g, "").slice(0, 10))}
                    placeholder="10-digit Indian mobile number"
                    className="dealbay-input"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col-reverse items-center justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row">
              <p className="flex items-center gap-1.5 text-xs text-slate-500">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#0879E8]" />
                Free to post • Direct buyer calls &amp; WhatsApp enquiries
              </p>
              <button
                type="submit"
                disabled={submitting || uploading}
                className="w-full rounded-full bg-gradient-to-r from-[#FF7A00] to-[#FF5500] px-8 py-3 text-sm font-extrabold text-white shadow-[0_6px_18px_rgba(255,101,0,0.3)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                {submitting ? "Publishing Ad..." : "Publish Free Ad"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
