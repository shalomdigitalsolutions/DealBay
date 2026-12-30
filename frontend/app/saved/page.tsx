"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Bookmark, Briefcase, Heart, MapPin, Sparkles, Tag } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { DEMO_JOBS } from "@/data/demo/jobs";
import { DEMO_CLASSIFIED_ADS, formatRelativeDate } from "@/data/demo/classifieds";
import { DEMO_SERVICES } from "@/data/demo/services";
import { formatINR, formatSalaryLPA, resolveMediaUrl } from "@/lib/utilities";

export default function SavedPage() {
  const { user } = useAuth();
  const savedAds = DEMO_CLASSIFIED_ADS.slice(0, 4);
  const savedJobs = DEMO_JOBS.slice(0, 2);
  const savedServices = DEMO_SERVICES.slice(0, 2);

  return (
    <div className="dealbay-container py-6 sm:py-10">
      <div className="flex flex-col justify-between gap-4 rounded-[22px] bg-gradient-to-r from-[#0879E8] to-[#07165B] p-6 text-white shadow-card sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFD900] px-3 py-1 text-xs font-extrabold text-[#07165B]">
            <Bookmark className="h-3.5 w-3.5" /> Saved Collection
          </span>
          <h1 className="mt-2.5 text-2xl font-extrabold sm:text-3xl">Your Saved Items &amp; Bookmarks</h1>
          <p className="mt-1 text-sm text-blue-100">
            Keep track of shortlisted products, dream jobs, and trusted local services in one place.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/classifieds"
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#07165B] hover:bg-[#FFD900]"
          >
            <Heart className="h-4 w-4 text-[#FF6500]" /> Browse Classifieds
          </Link>
          {!user && (
            <Link
              href="/login?next=/saved"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FF6500] px-4 py-2 text-xs font-bold text-white hover:brightness-110"
            >
              Sign In to Sync
            </Link>
          )}
        </div>
      </div>

      {/* Saved Classified Ads */}
      <section className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#07165B] sm:text-xl">
            <Tag className="h-5 w-5 text-[#0879E8]" /> Saved Classified Ads
          </h2>
          <Link href="/classifieds" className="text-xs font-bold text-[#0879E8] hover:underline sm:text-sm">
            Explore Classifieds →
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {savedAds.map((ad) => (
            <Link
              key={ad.id}
              href={`/classifieds/${ad.slug || ad.id}`}
              className="dealbay-card-hover overflow-hidden"
            >
              <div className="aspect-[4/3] bg-[#F7F9FC]">
                <img
                  src={resolveMediaUrl(ad.primary_image, "/images/placeholders/shopping.png")}
                  alt={ad.title}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="p-3.5">
                <p className="text-[11px] font-bold text-[#0879E8]">{ad.category_name}</p>
                <h3 className="mt-0.5 line-clamp-2 text-xs font-bold text-[#07165B] sm:text-sm">{ad.title}</h3>
                <p className="mt-1.5 text-sm font-extrabold text-[#04783A]">{formatINR(ad.price)}</p>
                <p className="mt-1 flex items-center gap-1 truncate text-[11px] text-slate-500">
                  <MapPin className="h-3 w-3 shrink-0 text-[#FF6500]" /> {ad.location} • {formatRelativeDate(ad.created_at)}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Saved Jobs & Services */}
      <section className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div>
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#07165B]">
              <Briefcase className="h-5 w-5 text-[#FF6500]" /> Bookmarked Jobs
            </h2>
            <Link href="/jobs" className="text-xs font-bold text-[#0879E8] hover:underline">
              Browse Jobs →
            </Link>
          </div>
          <div className="mt-3 space-y-3">
            {savedJobs.map((job) => (
              <Link
                key={job.id}
                href={`/jobs/job/${job.id}`}
                className="dealbay-card-hover flex items-center justify-between gap-4 p-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={resolveMediaUrl(job.company_logo, "/images/modules/jobs.png")}
                    alt={job.company_name}
                    className="h-12 w-12 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-[#07165B]">{job.title}</h3>
                    <p className="truncate text-xs text-slate-600">{job.company_name} • {job.city}</p>
                    <p className="mt-0.5 text-xs font-bold text-[#FF6500]">
                      {formatSalaryLPA(job.salary_min_inr, job.salary_max_inr)}
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#0879E8]" />
              </Link>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#07165B]">
              <Sparkles className="h-5 w-5 text-[#9333EA]" /> Saved Local Services
            </h2>
            <Link href="/services" className="text-xs font-bold text-[#0879E8] hover:underline">
              Book Services →
            </Link>
          </div>
          <div className="mt-3 space-y-3">
            {savedServices.map((svc) => (
              <Link
                key={svc.id}
                href={`/services?search=${encodeURIComponent(svc.title)}`}
                className="dealbay-card-hover flex items-center justify-between gap-4 p-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={resolveMediaUrl(svc.image_url, "/images/modules/services.png")}
                    alt={svc.title}
                    className="h-12 w-12 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-[#07165B]">{svc.title}</h3>
                    <p className="truncate text-xs text-slate-600">{svc.provider_name} • {svc.city}</p>
                    <p className="mt-0.5 text-xs font-bold text-[#0879E8]">{formatINR(svc.base_price)}</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#0879E8]" />
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
