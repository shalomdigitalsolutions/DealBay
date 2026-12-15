"use client";

import React from "react";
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

const POST_OPTIONS = [
  {
    title: "Sell a Product",
    desc: "List electronics, fashion, handloom, or groceries on Shopping Marketplace.",
    href: "/dashboard/listings?create=product",
    icon: ShoppingBag,
    color: "bg-blue-50 text-[#1769AA]",
  },
  {
    title: "Add a Business Listing",
    desc: "Showcase wholesale products, MOQ, and receive B2B quotations.",
    href: "/dashboard/listings?create=b2b",
    icon: Building2,
    color: "bg-indigo-50 text-indigo-700",
  },
  {
    title: "Post a Job",
    desc: "Hire qualified Indian talent and review candidate resumes.",
    href: "/dashboard/listings?create=job",
    icon: Briefcase,
    color: "bg-sky-50 text-sky-700",
  },
  {
    title: "Create Matrimony Profile",
    desc: "Publish a privacy-protected matchmaking profile with photo controls.",
    href: "/dashboard/interests?create=profile",
    icon: HeartHandshake,
    color: "bg-rose-50 text-rose-700",
  },
  {
    title: "Offer a Service",
    desc: "Accept local home or technical service bookings in your city.",
    href: "/dashboard/bookings?create=service",
    icon: Wrench,
    color: "bg-amber-50 text-amber-700",
  },
  {
    title: "Create a Course",
    desc: "Teach digital skills, upload lessons, quizzes, and issue certificates.",
    href: "/dashboard/courses?create=course",
    icon: GraduationCap,
    color: "bg-emerald-50 text-emerald-700",
  },
];

export function PostAdModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-3xl rounded-2xl bg-white p-6 shadow-2xl">
        <button
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-6">
          <span className="inline-block rounded-full bg-[#EAF3FC] px-3 py-1 text-xs font-semibold text-[#1769AA]">
            DealBay Listing Center
          </span>
          <h2 className="mt-2 text-2xl font-bold text-[#123B63]">What would you like to post?</h2>
          <p className="mt-1 text-sm text-slate-600">
            All public listings undergo quick moderation review before going live on DealBay.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {POST_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            return (
              <Link
                key={opt.title}
                href={opt.href}
                onClick={onClose}
                className="flex items-start gap-3.5 rounded-xl border border-slate-200 p-4 transition hover:border-[#1769AA] hover:bg-[#EAF3FC]/35"
              >
                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${opt.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900">{opt.title}</h3>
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
