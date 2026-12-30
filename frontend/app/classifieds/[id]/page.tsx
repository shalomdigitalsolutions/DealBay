"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  BadgeCheck,
  Calendar,
  ChevronRight,
  Eye,
  Heart,
  MapPin,
  MessageCircle,
  Phone,
  PlusCircle,
  Share2,
  ShieldAlert,
  Tag,
} from "lucide-react";
import { ClassifiedCard } from "@/components/classifieds/ClassifiedCard";
import {
  buildWhatsAppUrl,
  formatRelativeDate,
  getConditionMeta,
} from "@/data/demo/classifieds";
import { api } from "@/lib/api";
import { formatINR, resolveMediaUrl } from "@/lib/utilities";
import type { ClassifiedAd } from "@/types/dealbay";

interface ClassifiedDetailResponse extends ClassifiedAd {
  related_ads?: ClassifiedAd[];
}

export default function ClassifiedDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const key = String(params?.id || "");

  const [selectedImgIdx, setSelectedImgIdx] = useState(0);
  const [showPhone, setShowPhone] = useState(false);
  const [showMessageForm, setShowMessageForm] = useState(false);
  const [messageText, setMessageText] = useState("");
  const [sendSuccess, setSendSuccess] = useState("");
  const [sendErr, setSendErr] = useState("");
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [featuring, setFeaturing] = useState(false);
  const [featureMsg, setFeatureMsg] = useState("");
  const [featureErr, setFeatureErr] = useState("");

  const { data: ad, isLoading, error } = useQuery({
    queryKey: ["classified-detail", key],
    queryFn: () => api.get<ClassifiedDetailResponse>(`/classifieds/ads/${key}/`, { skipAuth: true }),
    enabled: Boolean(key),
  });

  const { data: savedData } = useQuery({
    queryKey: ["classified-saved"],
    queryFn: () => api.get<{ saved_ids: number[] }>("/classifieds/saved/"),
  });

  const savedIds = savedData?.saved_ids || [];

  const handleToggleSave = async (adId: number) => {
    try {
      const res = await api.post<{ saved: boolean; saved_ids: number[] }>("/classifieds/saved/", { ad_id: adId });
      queryClient.setQueryData(["classified-saved"], { saved_ids: res.saved_ids });
    } catch {
      router.push(`/login?next=/classifieds/${key}`);
    }
  };

  const handleShare = async () => {
    if (typeof window === "undefined") return;
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: ad?.title, url: shareUrl });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ad) return;
    setSending(true);
    setSendErr("");
    setSendSuccess("");
    try {
      const res = await api.post<{ detail: string }>(`/classifieds/ads/${ad.id}/contact/`, {
        message: messageText,
      });
      setSendSuccess(res.detail || "Your message has been sent to the seller!");
      setShowPhone(true);
      setMessageText("");
    } catch (err: unknown) {
      setSendErr(err instanceof Error ? err.message : "Could not send message. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const handleFeatureAd = async () => {
    if (!ad) return;
    setFeaturing(true);
    setFeatureErr("");
    setFeatureMsg("");
    try {
      const order = await api.post<{
        payment: { id: number };
        razorpay: { order_id: string; mode: string };
      }>("/payments/create/", {
        module: "classifieds",
        target_type: "featured_ad",
        target_id: ad.id,
      });
      await api.post("/payments/verify/", {
        payment_id: order.payment.id,
        razorpay_order_id: order.razorpay.order_id,
        razorpay_payment_id: `pay_feat_${Date.now()}`,
        sandbox_confirm: true,
      });
      setFeatureMsg("Ad promoted to Featured! It now appears at the top of Classifieds.");
      queryClient.invalidateQueries({ queryKey: ["classified-detail", key] });
    } catch (err: unknown) {
      setFeatureErr(err instanceof Error ? err.message : "Sign in as the ad owner to promote this listing.");
    } finally {
      setFeaturing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="dealbay-container py-10">
        <div className="h-96 animate-pulse rounded-[24px] bg-slate-100" />
      </div>
    );
  }

  if (error || !ad) {
    return (
      <div className="dealbay-container py-16 text-center">
        <Tag className="mx-auto h-12 w-12 text-slate-300" />
        <h1 className="mt-4 text-2xl font-extrabold text-[#07165B]">Listing Not Found</h1>
        <p className="mt-2 text-sm text-slate-600">
          This classified ad may have been sold or removed.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/classifieds" className="dealbay-btn-primary">
            <ArrowLeft className="h-4 w-4" /> Browse Classifieds
          </Link>
          <Link href="/classifieds/post" className="dealbay-btn-orange">
            <PlusCircle className="h-4 w-4" /> Post Your Ad
          </Link>
        </div>
      </div>
    );
  }

  const images = ad.images?.length ? ad.images : [ad.primary_image || "/images/placeholders/shopping.png"];
  const activeImg = resolveMediaUrl(images[selectedImgIdx] || images[0], "/images/placeholders/shopping.png");
  const cond = getConditionMeta(ad.condition);
  const priceLabel = formatINR(ad.price);
  const waUrl = buildWhatsAppUrl(ad.seller_phone, ad.title, priceLabel);
  const isSaved = savedIds.includes(ad.id);
  const cleanPhone = ad.seller_phone.replace(/\D/g, "").slice(-10);
  const maskedPhone = `${cleanPhone.slice(0, 2)}••••••${cleanPhone.slice(-2)}`;
  const relatedAds = ad.related_ads || [];

  return (
    <div className="min-h-screen bg-[#F7F9FC] pb-14">
      <div className="dealbay-container py-5 sm:py-7">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-500">
          <Link href="/" className="hover:text-[#0879E8]">Home</Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link href="/classifieds" className="hover:text-[#0879E8]">Classifieds</Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link href={`/classifieds?category=${ad.category_slug}`} className="hover:text-[#0879E8]">
            {ad.category_name}
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="line-clamp-1 max-w-[200px] text-[#07165B]">{ad.title}</span>
        </nav>

        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Gallery + Details */}
          <div className="space-y-5 lg:col-span-8">
            {/* Image Gallery Card */}
            <div className="overflow-hidden rounded-[24px] border border-slate-200 bg-white p-3 shadow-[0_4px_18px_rgba(7,22,91,0.05)] sm:p-4">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[18px] bg-slate-100">
                <img
                  src={activeImg}
                  alt={ad.title}
                  className="h-full w-full object-contain sm:object-cover"
                />
                <div className="absolute left-3 top-3 flex flex-wrap gap-2">
                  <span className={`rounded-full border px-3 py-1 text-xs font-extrabold uppercase shadow-sm ${cond.badgeClass}`}>
                    {cond.label}
                  </span>
                  {ad.is_featured && (
                    <span className="rounded-full bg-[#FF6500] px-3 py-1 text-xs font-extrabold uppercase text-white shadow-sm">
                      Featured
                    </span>
                  )}
                </div>

                <div className="absolute right-3 top-3 flex gap-2">
                  <button
                    type="button"
                    onClick={handleShare}
                    aria-label="Share listing"
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-[#07165B] shadow-md transition hover:text-[#0879E8]"
                  >
                    <Share2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleSave(ad.id)}
                    aria-label={isSaved ? "Remove from saved" : "Save ad"}
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-[#07165B] shadow-md transition hover:text-[#FF6500]"
                  >
                    <Heart className={`h-4 w-4 ${isSaved ? "fill-[#FF6500] text-[#FF6500]" : ""}`} />
                  </button>
                </div>

                {copied && (
                  <span className="absolute bottom-3 right-3 rounded-full bg-[#07165B] px-3 py-1 text-xs font-bold text-white shadow-lg">
                    Link copied!
                  </span>
                )}
              </div>

              {images.length > 1 && (
                <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
                  {images.map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedImgIdx(idx)}
                      className={`h-16 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                        idx === selectedImgIdx
                          ? "border-[#0879E8] ring-2 ring-[#0879E8]/20"
                          : "border-slate-200 opacity-75 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={resolveMediaUrl(img, "/images/placeholders/shopping.png")}
                        alt={`${ad.title} photo ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Product Description & Specs */}
            <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-[0_4px_18px_rgba(7,22,91,0.05)] sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <h2 className="text-lg font-extrabold text-[#07165B]">Overview &amp; Details</h2>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                  <Eye className="h-3.5 w-3.5 text-[#0879E8]" /> {ad.views_count} views
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  { label: "Category", value: ad.category_name },
                  { label: "Condition", value: cond.label },
                  { label: "Location", value: ad.location },
                  { label: "Price Type", value: ad.is_negotiable ? "Negotiable" : "Fixed Price" },
                  { label: "Posted By", value: ad.seller_type || "Individual" },
                  { label: "Ad ID", value: `#DB-${ad.id}` },
                ].map((spec) => (
                  <div key={spec.label} className="rounded-xl bg-[#F7FBFF] p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {spec.label}
                    </p>
                    <p className="mt-0.5 text-sm font-extrabold text-[#07165B]">{spec.value}</p>
                  </div>
                ))}
              </div>

              <div className="mt-6">
                <h3 className="text-base font-extrabold text-[#07165B]">Description</h3>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                  {ad.description}
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Price, Seller Card & Actions */}
          <aside className="space-y-5 lg:col-span-4">
            {/* Price & Title Summary */}
            <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-[0_4px_18px_rgba(7,22,91,0.05)] sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-3xl font-black tracking-tight text-[#04783A]">
                  {priceLabel}
                </span>
                {ad.is_negotiable && Number(ad.price) > 0 && (
                  <span className="rounded-full bg-[#E7F6FF] px-3 py-1 text-xs font-extrabold text-[#0879E8]">
                    Negotiable
                  </span>
                )}
              </div>

              <h1 className="mt-2.5 text-lg font-extrabold leading-snug text-slate-900">
                {ad.title}
              </h1>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-4 w-4 text-[#FF6500]" /> {ad.location}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-[#0879E8]" /> {formatRelativeDate(ad.created_at)}
                </span>
              </div>

              <div className="mt-5 space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowPhone(true);
                    setShowMessageForm(true);
                    if (!messageText) {
                      setMessageText(`Hi ${ad.seller_name}, I'm interested in "${ad.title}" (${priceLabel}). Is it available?`);
                    }
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0879E8] px-5 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#07165B]"
                >
                  <Phone className="h-4 w-4" /> Contact Seller
                </button>

                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FF7A00] to-[#FF5500] px-5 py-3 text-sm font-extrabold text-white shadow-sm transition hover:brightness-105"
                >
                  <MessageCircle className="h-4 w-4" /> Chat on WhatsApp
                </a>

                {!ad.is_featured && (
                  <button
                    type="button"
                    disabled={featuring}
                    onClick={handleFeatureAd}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#FFD900] bg-[#FFF2B8] px-5 py-2.5 text-xs font-extrabold text-[#07165B] transition hover:bg-[#FFD900] disabled:opacity-60"
                  >
                    <Tag className="h-3.5 w-3.5 text-[#FF6500]" />
                    {featuring ? "Promoting..." : "Promote as Featured Ad (₹199)"}
                  </button>
                )}
                {featureMsg && <p className="text-center text-xs font-bold text-emerald-700">{featureMsg}</p>}
                {featureErr && <p className="text-center text-xs font-bold text-red-600">{featureErr}</p>}
              </div>

              {/* Phone reveal pill */}
              <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-200 bg-[#F7FBFF] px-3.5 py-2.5 text-xs">
                <span className="font-bold text-[#07165B]">
                  Phone:{" "}
                  {showPhone ? (
                    <a href={`tel:+91${cleanPhone}`} className="text-[#0879E8] underline">
                      +91 {cleanPhone}
                    </a>
                  ) : (
                    <span className="text-slate-500">+91 {maskedPhone}</span>
                  )}
                </span>
                {!showPhone && (
                  <button
                    type="button"
                    onClick={() => setShowPhone(true)}
                    className="font-extrabold text-[#FF6500] hover:underline"
                  >
                    Reveal
                  </button>
                )}
              </div>

              {/* Inline Message Form */}
              {showMessageForm && (
                <form onSubmit={handleContactSubmit} className="mt-4 space-y-2.5 border-t border-slate-100 pt-4">
                  <label className="block text-xs font-extrabold text-[#07165B]">
                    Send message to {ad.seller_name}
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder="Ask about condition, availability, or make an offer..."
                    className="dealbay-input text-xs"
                  />
                  {sendSuccess && (
                    <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">
                      {sendSuccess}
                    </p>
                  )}
                  {sendErr && (
                    <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                      {sendErr}
                    </p>
                  )}
                  <button type="submit" disabled={sending} className="dealbay-btn-primary w-full py-2 text-xs">
                    {sending ? "Sending..." : "Send Enquiry"}
                  </button>
                </form>
              )}
            </div>

            {/* Seller Info Card */}
            <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-[0_4px_18px_rgba(7,22,91,0.05)]">
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Seller Information
              </p>
              <div className="mt-3 flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0879E8] to-[#07165B] text-base font-black text-white">
                  {ad.seller_name.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="truncate text-base font-extrabold text-[#07165B]">
                      {ad.seller_name}
                    </h3>
                    {ad.seller_verified && (
                      <BadgeCheck className="h-4 w-4 shrink-0 text-[#0879E8]" aria-label="Verified seller" />
                    )}
                  </div>
                  <p className="text-xs font-medium text-slate-500">
                    Member since {ad.seller_member_since || "2024"} • {ad.seller_type}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-xs text-slate-600">
                {ad.seller_verified
                  ? "This seller's DealBay account has been verified."
                  : "Individual local seller on DealBay Classifieds."}
              </p>
            </div>

            {/* Safety Tips */}
            <div className="rounded-[24px] border border-[#FCD34D]/60 bg-[#FFFBEB] p-5">
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#92400E]">
                <ShieldAlert className="h-4 w-4 text-[#FF6500]" /> Safety Tips for Buyers
              </h3>
              <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#78350F]">
                <li>• Meet the seller in a safe, well-lit public location.</li>
                <li>• Inspect the item thoroughly before making any payment.</li>
                <li>• Never send advance deposits or scan unknown QR codes.</li>
              </ul>
            </div>
          </aside>
        </div>

        {/* Related Classified Ads */}
        {relatedAds.length > 0 && (
          <section className="mt-12">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-[#07165B]">Similar Ads Nearby</h2>
              <Link
                href={`/classifieds?category=${ad.category_slug}`}
                className="text-xs font-bold text-[#0879E8] hover:underline sm:text-sm"
              >
                View all in {ad.category_name} →
              </Link>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {relatedAds.map((rel) => (
                <ClassifiedCard
                  key={rel.id}
                  ad={rel}
                  isSaved={savedIds.includes(rel.id)}
                  onToggleSave={handleToggleSave}
                  onContact={(item) => router.push(`/classifieds/${item.slug || item.id}`)}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
