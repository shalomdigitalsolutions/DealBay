"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Briefcase, MapPin, Search } from "lucide-react";
import { api } from "@/lib/api";
import { formatSalaryLPA, INDIAN_CITIES } from "@/lib/utilities";
import type { Job } from "@/types/dealbay";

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

  return (
    <div className="dealbay-container py-8">
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-[#EAF3FC] p-6 sm:flex-row sm:items-center">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#1769AA]">DealBay Careers</span>
          <h1 className="mt-1 text-2xl font-extrabold text-[#123B63]">Indian Jobs &amp; Recruitment Portal</h1>
          <p className="mt-1 text-sm text-slate-600">Explore verified openings across Hyderabad, Bengaluru, Pune, Mumbai, and remote teams.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/jobs/companies" className="dealbay-btn-primary">Employer Portal</Link>
          <Link href="/dashboard/applications" className="dealbay-btn-secondary bg-white">My Applications</Link>
        </div>
      </div>

      <div className="dealbay-card mt-6 grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Job title, skills..." className="dealbay-input pl-9" />
        </div>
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

      {isLoading ? (
        <p className="mt-8 text-sm text-slate-500">Loading job openings...</p>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {jobsRes?.results?.map((job) => (
            <Link key={job.id} href={`/jobs/job/${job.id}`} className="dealbay-card-hover flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-[#1769AA]">{job.category_name}</span>
                    <h2 className="mt-1 text-lg font-bold text-slate-900">{job.title}</h2>
                  </div>
                  <span className="rounded-xl bg-[#EAF3FC] px-3 py-1 text-xs font-semibold text-[#1769AA]">
                    {job.employment_type.replace("_", " ")}
                  </span>
                </div>
                <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-slate-700">
                  <Briefcase className="h-4 w-4 text-slate-400" /> {job.company_name}
                  {job.employer_verified && <BadgeCheck className="h-4 w-4 text-[#1769AA]" />}
                </p>
                <p className="mt-2 line-clamp-2 text-sm text-slate-600">{job.description}</p>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                <span className="flex items-center gap-1 text-slate-500">
                  <MapPin className="h-3.5 w-3.5" /> {job.city}, {job.state} • {job.experience_min_years}–{job.experience_max_years} yrs
                </span>
                <span className="font-bold text-[#123B63]">{formatSalaryLPA(job.salary_min_inr, job.salary_max_inr)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
