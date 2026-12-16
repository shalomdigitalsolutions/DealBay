"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import {
  Briefcase,
  Building2,
  GraduationCap,
  HeartHandshake,
  ShoppingBag,
  Wrench,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/auth";

const POST_OPTIONS = [
  {
    title: "Sell a Product",
    desc: "List electronics, fashion, handloom, or groceries on Shopping Marketplace.",
    href: "/dashboard/listings?create=product",
    icon: ShoppingBag,
    color: "bg-[#E7F6FF] text-[#0879E8]",
  },
  {
    title: "Add a Business Listing",
    desc: "Showcase wholesale products, MOQ, and receive B2B quotations.",
    href: "/dashboard/listings?create=b2b",
    icon: Building2,
    color: "bg-[#DFFFE5] text-[#04783A]",
  },
  {
    title: "Post a Job",
    desc: "Hire qualified Indian talent and review candidate resumes.",
    href: "/dashboard/listings?create=job",
    icon: Briefcase,
    color: "bg-[#FFF2B8] text-[#FF6500]",
  },
  {
    title: "Create Matrimony Profile",
    desc: "Publish a privacy-protected matchmaking profile with photo controls.",
    href: "/dashboard/interests?create=profile",
    icon: HeartHandshake,
    color: "bg-[#FFE4F1] text-[#C2066A]",
  },
  {
    title: "Offer a Service",
    desc: "Accept local home or technical service bookings in your city.",
    href: "/dashboard/bookings?create=service",
    icon: Wrench,
    color: "bg-[#F0E3FF] text-[#7E22CE]",
  },
  {
    title: "Create a Course",
    desc: "Teach digital skills, upload lessons, quizzes, and issue certificates.",
    href: "/dashboard/courses?create=course",
    icon: GraduationCap,
    color: "bg-[#E7F6FF] text-[#024A8F]",
  },
];

export function PostAdModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user } = useAuth();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-ad-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#07165B]/50 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-[24px] bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-[#07165B]"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5 pr-8">
          <span className="inline-block rounded-full bg-[#FFF2B8] px-3 py-1 text-xs font-extrabold text-[#07165B]">
            DealBay Listing Center
          </span>
          <h2 id="post-ad-modal-title" className="mt-2 text-2xl font-extrabold text-[#07165B]">
            What would you like to post?
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            All public listings undergo quick moderation review before going live on DealBay.
          </p>
          {!user && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#E7F6FF] px-4 py-2.5 text-xs text-[#07165B]">
              <span className="font-semibold">Sign in once with your DealBay account to publish listings.</span>
              <Link
                href="/login?next=/dashboard/listings"
                onClick={onClose}
                className="rounded-full bg-[#FF6500] px-3.5 py-1 font-bold text-white hover:brightness-105"
              >
                Login / Register
              </Link>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {POST_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            return (
              <Link
                key={opt.title}
                href={opt.href}
                onClick={onClose}
                className="flex items-start gap-3.5 rounded-2xl border border-slate-200 p-4 transition hover:border-[#0879E8] hover:bg-[#E7F6FF]/40"
              >
                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${opt.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-[#07165B]">{opt.title}</h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{opt.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
