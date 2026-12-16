"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  BadgeCheck,
  Briefcase,
  Building2,
  ChevronRight,
  Code2,
  Coins,
  Factory,
  FileText,
  GraduationCap,
  HardHat,
  Headphones,
  HeartPulse,
  LayoutGrid,
  Megaphone,
  Plane,
  PlusCircle,
  Search,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import { api } from "@/lib/api";
import { DEMO_EMPLOYERS } from "@/data/demo/jobs";
import { INDIAN_CITIES } from "@/lib/utilities";
import { ModuleHeroBanner } from "@/components/modules/ModuleHeroBanner";
import { ModuleSearchBar } from "@/components/modules/ModuleSearchBar";
import { ModuleQuickActions } from "@/components/modules/ModuleQuickActions";
import { PromotionalBanner } from "@/components/modules/PromotionalBanner";
import { ModuleCategoryGrid } from "@/components/modules/ModuleCategoryGrid";
import { JobCard } from "@/components/modules/JobCard";
import type { Job } from "@/types/dealbay";

const JOBS_PROMO_SLIDES = [
  {
    id: "career-starts",
    titlePrefix: "Your Career",
    titleHighlight: "Starts Here!",
    ctaLabel: "Explore Openings",
    ctaHref: "#latest-jobs",
    ctaStyle: "yellow" as const,
    image: "/images/banners/jobs-professionals-hero.jpg",
    imageAlt: "Indian professionals advancing their careers",
    gradientClass: "from-[#0652B5] via-[#0879E8] to-[#07165B]",
    highlights: ["Full-Time Jobs", "Part-Time Jobs", "Work From Home", "Fresher & Experienced", "Across India"],
  },
  {
    id: "remote-hiring",
    titlePrefix: "Verified Tech &",
    titleHighlight: "Hybrid Roles",
    ctaLabel: "View Remote Jobs",
    ctaHref: "/jobs/search",
    ctaStyle: "yellow" as const,
    image: "/images/banners/hero-slide-3.jpg",
    imageAlt: "Remote and hybrid career opportunities",
    gradientClass: "from-[#07165B] via-[#0879E8] to-[#0284C7]",
    highlights: ["Verified Employers", "Direct HR Apply", "Transparent CTC", "Resume Builder", "Fast Shortlisting"],
  },
];

const COMPANY_LOGOS: Record<number, string> = {
  1: "/images/jobs/companies/deccan-cloud-labs.jpg",
  2: "/images/jobs/companies/nandi-fintech.jpg",
  3: "/images/jobs/companies/coromandel-digital.jpg",
  4: "/images/jobs/companies/western-ghats-logistics.jpg",
  5: "/images/jobs/companies/sahyadri-design.jpg",
  6: "/images/jobs/companies/indraprastha-retail.jpg",
  7: "/images/jobs/companies/amaravati-techworks.jpg",
};

export default function JobsPage() {
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [empType, setEmpType] = useState("");
  const [category, setCategory] = useState("");

  const { data: categories } = useQuery({
    queryKey: ["job-categories"],
    queryFn: () => api.get<{ id: number; name: string; slug: string }[]>("/jobs/categories/", { skipAuth: true }),
  });

  const qs = new URLSearchParams();
  if (search) qs.set("search", search);
  if (city) qs.set("city", city);
  if (empType) qs.set("employment_type", empType);
  if (category) qs.set("category", category);

  const { data: jobsRes, isLoading } = useQuery({
    queryKey: ["jobs-listings", search, city, empType, category],
    queryFn: () => api.get<{ results: Job[] }>(`/jobs/listings/?${qs.toString()}`, { skipAuth: true }),
  });

  const quickActions = [
    {
      label: "Find Jobs",
      icon: <Search className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#E7F6FF] text-[#0879E8]",
      href: "#latest-jobs",
    },
    {
      label: "Hire Talent",
      icon: <UserCheck className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#DFFFE5] text-[#16A34A]",
      href: "/jobs/companies",
    },
    {
      label: "Internships",
      icon: <GraduationCap className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#FFF2B8] text-[#EA580C]",
      onClick: () => setEmpType("internship"),
    },
    {
      label: "Post a Job",
      icon: <PlusCircle className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#FFE4E6] text-[#E11D48]",
      href: "/dashboard/listings?create=job",
    },
    {
      label: "Explore Companies",
      icon: <Building2 className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#F0E3FF] text-[#7E22CE]",
      href: "#featured-companies",
    },
    {
      label: "Create Resume",
      icon: <FileText className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#E7F6FF] text-[#07165B]",
      href: "/dashboard/profile",
    },
  ];

  const jobCategories10 = [
    { label: "IT & Software", icon: <Code2 className="h-5 w-5 text-[#0879E8]" />, onClick: () => setCategory("software-it") },
    { label: "Manufacturing & Production", icon: <Factory className="h-5 w-5 text-[#EA580C]" />, onClick: () => setSearch("Operations") },
    { label: "Civil & Construction", icon: <HardHat className="h-5 w-5 text-[#D97706]" />, onClick: () => setSearch("Engineer") },
    { label: "Healthcare & Pharma", icon: <HeartPulse className="h-5 w-5 text-[#E11D48]" />, onClick: () => setSearch("Healthcare") },
    { label: "Education & Training", icon: <GraduationCap className="h-5 w-5 text-[#7E22CE]" />, onClick: () => setSearch("Trainer") },
    { label: "Banking & Finance", icon: <Coins className="h-5 w-5 text-[#16A34A]" />, onClick: () => setCategory("finance-accounting") },
    { label: "Sales & Marketing", icon: <Megaphone className="h-5 w-5 text-[#FF6500]" />, onClick: () => setCategory("sales-bd") },
    { label: "BPO / Customer Support", icon: <Headphones className="h-5 w-5 text-[#0284C7]" />, onClick: () => setCategory("customer-ops") },
    { label: "Hospitality & Tourism", icon: <Plane className="h-5 w-5 text-[#0879E8]" />, onClick: () => setSearch("Manager") },
    { label: "More Categories", icon: <LayoutGrid className="h-5 w-5 text-[#0879E8]" />, href: "/jobs/categories" },
  ];

  const jobs = jobsRes?.results || [];

  return (
    <div className="bg-[#F7F9FC] pb-10">
      {/* 1 & 2. Blue Jobs & Recruitment Hero Banner */}
      <ModuleHeroBanner
        theme="jobs"
        icon={<Briefcase className="h-6 w-6 sm:h-8 sm:w-8" />}
        titlePrefix="Jobs &"
        titleHighlight="Recruitment"
        subtitle="Find Verified Jobs | Hire Top Indian Talent"
        image="/images/banners/jobs-professionals-hero.jpg"
        imageAlt="Indian corporate professionals on DealBay Jobs"
        ctaSlot={
          <>
            <Link href="/jobs/companies" className="dealbay-btn-orange px-4 py-2 text-xs">
              Employer Portal
            </Link>
            <Link href="/dashboard/applications" className="rounded-full bg-white px-4 py-2 text-xs font-extrabold text-[#07165B] hover:bg-[#FFD900]">
              My Applications
            </Link>
          </>
        }
      />

      {/* 3. Overlapping Search Bar */}
      <ModuleSearchBar
        value={search}
        onChange={setSearch}
        onSubmit={(val) => setSearch(val)}
        placeholder="Search Jobs, Companies, Skills, Locations..."
      />

      {/* 4. Six Quick Actions */}
      <ModuleQuickActions items={quickActions} />

      {/* 5 & 6. Promotional Banner with Job Highlights */}
      <PromotionalBanner slides={JOBS_PROMO_SLIDES} dotCount={3} />

      {/* 7. Browse Jobs by Category (5-Column Mobile Grid) */}
      <ModuleCategoryGrid
        title="Browse Jobs by Category"
        titleIcon={
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#0879E8] text-white">
            <LayoutGrid className="h-3.5 w-3.5" />
          </span>
        }
        viewAllHref="/jobs/categories"
        columns={5}
        items={jobCategories10}
      />

      {/* 8. Company Hiring Promotional Banner */}
      <section className="mx-auto mt-5 w-full max-w-7xl px-2.5 sm:mt-7 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-200/80 bg-gradient-to-r from-[#FFF8E6] via-white to-[#FFF2B8] px-4 py-3.5 shadow-sm sm:px-6 sm:py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FF8B00] to-[#FF5200] text-white shadow sm:h-12 sm:w-12">
              <Users className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <div>
              <h2 className="text-sm font-black text-[#07165B] sm:text-lg">
                Hiring Top Talent Across India?
              </h2>
              <p className="text-[11px] font-medium text-slate-600 sm:text-xs">
                Post verified openings and review candidate resumes effortlessly.
              </p>
            </div>
          </div>
          <Link
            href="/dashboard/listings?create=job"
            className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#FF7A00] to-[#FF5500] px-4 py-2 text-xs font-extrabold text-white shadow transition hover:brightness-105 sm:px-5 sm:py-2.5 sm:text-sm"
          >
            Post a Job Now <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Filters */}
      <section className="mx-auto mt-6 w-full max-w-7xl px-2.5 sm:px-6 lg:px-8">
        <div className="dealbay-card grid grid-cols-1 gap-3 p-3.5 sm:grid-cols-4 sm:p-4">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Job title, skills..." className="dealbay-input" />
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="dealbay-input">
            <option value="">All Categories</option>
            {categories?.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
          </select>
          <select value={city} onChange={(e) => setCity(e.target.value)} className="dealbay-input">
            <option value="">All Cities</option>
            {INDIAN_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={empType} onChange={(e) => setEmpType(e.target.value)} className="dealbay-input">
            <option value="">All Employment Types</option>
            <option value="full_time">Full Time</option>
            <option value="part_time">Part Time</option>
            <option value="contract">Contract</option>
            <option value="internship">Internship</option>
            <option value="remote">Remote</option>
          </select>
        </div>
      </section>

      {/* 9. Latest Jobs */}
      <section id="latest-jobs" className="mx-auto mt-6 w-full max-w-7xl px-2.5 sm:mt-8 sm:px-6 lg:px-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-black text-[#07165B] sm:text-xl">Latest Jobs</h2>
          <Link href="/jobs/search" className="text-xs font-bold text-[#0879E8] hover:underline sm:text-sm">
            View All →
          </Link>
        </div>

        {isLoading ? (
          <p className="text-sm text-slate-500">Loading job openings...</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {jobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        )}
      </section>

      {/* 10. Featured Companies */}
      <section id="featured-companies" className="mx-auto mt-9 w-full max-w-7xl px-2.5 sm:px-6 lg:px-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-black text-[#07165B] sm:text-xl">Featured Companies</h2>
          <Link href="/jobs/companies" className="text-xs font-bold text-[#0879E8] hover:underline sm:text-sm">
            Employer Portal →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {DEMO_EMPLOYERS.slice(0, 4).map((emp) => (
            <Link
              key={emp.id}
              href="/jobs/companies"
              className="dealbay-card-hover flex flex-col justify-between p-3.5 sm:p-4"
            >
              <div className="flex items-center gap-2.5">
                <img
                  src={COMPANY_LOGOS[emp.id] || "/images/modules/jobs.png"}
                  alt={emp.company_name}
                  className="h-11 w-11 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <h3 className="truncate text-xs font-extrabold text-[#07165B] sm:text-sm">{emp.company_name}</h3>
                    {emp.is_verified && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#0879E8]" />}
                  </div>
                  <p className="truncate text-[10.5px] font-semibold text-[#0879E8]">{emp.industry}</p>
                </div>
              </div>
              <p className="mt-2 line-clamp-2 text-[11px] text-slate-600">{emp.description}</p>
              <p className="mt-2 text-[10.5px] font-bold text-slate-500">
                {emp.city}, {emp.state}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* 11. Recommended Jobs */}
      {jobs.length > 0 && (
        <section className="mx-auto mt-9 w-full max-w-7xl px-2.5 sm:px-6 lg:px-8">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-base font-black text-[#07165B] sm:text-xl">
              <Sparkles className="h-4 w-4 text-[#FF6500]" /> Recommended Jobs
            </h2>
            <Link href="/jobs/search" className="text-xs font-bold text-[#0879E8] hover:underline sm:text-sm">
              Explore More →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {jobs.slice(0, 4).map((job) => (
              <JobCard key={`rec-${job.id}`} job={job} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
