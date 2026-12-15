import React from "react";
import Link from "next/link";
import { BadgeCheck, Layers, ShieldCheck, Users } from "lucide-react";

export default function AboutPage() {
  return (
    <div className="dealbay-container py-10">
      <div className="dealbay-card p-8">
        <span className="rounded-full bg-[#EAF3FC] px-3 py-1 text-xs font-semibold text-[#1769AA]">
          About DealBay
        </span>
        <h1 className="mt-3 text-3xl font-extrabold text-[#123B63]">Everything You Need, One Place.</h1>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-slate-600">
          DealBay is a unified Indian multi-service digital marketplace bringing together retail shopping, wholesale B2B
          trade, jobs &amp; recruitment, privacy-protected matrimony, verified local services, and digital skills
          training under a single trusted user account.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="rounded-2xl bg-[#F7F9FC] p-5">
            <Users className="h-7 w-7 text-[#1769AA]" />
            <h2 className="mt-3 font-bold text-[#123B63]">One Common Account</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Register once and seamlessly buy, sell, apply for jobs, request B2B quotes, book local technicians, or
              teach courses.
            </p>
          </div>
          <div className="rounded-2xl bg-[#F7F9FC] p-5">
            <ShieldCheck className="h-7 w-7 text-[#1769AA]" />
            <h2 className="mt-3 font-bold text-[#123B63]">Moderation &amp; Trust</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Every seller, employer, service provider, matrimonial profile, and public listing is reviewed before
              publication.
            </p>
          </div>
          <div className="rounded-2xl bg-[#F7F9FC] p-5">
            <Layers className="h-7 w-7 text-[#1769AA]" />
            <h2 className="mt-3 font-bold text-[#123B63]">Built for India</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              INR pricing, Indian cities &amp; PIN codes, GST-ready B2B profiles, and Razorpay payment verification.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/explore" className="dealbay-btn-primary">
            <BadgeCheck className="h-4 w-4" /> Explore Marketplace
          </Link>
          <Link href="/register" className="dealbay-btn-secondary">
            Create Free Account
          </Link>
        </div>
      </div>
    </div>
  );
}
