"use client";

import React from "react";
import Link from "next/link";
import { BadgeCheck, Briefcase, MapPin } from "lucide-react";
import { formatSalaryLPA, resolveMediaUrl } from "@/lib/utilities";
import type { Job } from "@/types/dealbay";

export function JobCard({ job }: { job: Job }) {
  return (
    <Link
      href={`/jobs/job/${job.id}`}
      className="dealbay-card-hover flex flex-col justify-between p-4 sm:p-5"
    >
      <div>
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex min-w-0 items-start gap-3">
            <img
              src={resolveMediaUrl(job.company_logo, "/images/modules/jobs.png")}
              alt={job.company_name}
              className="h-12 w-12 shrink-0 rounded-2xl border border-slate-100 object-cover"
            />
            <div className="min-w-0">
              <span className="text-[11px] font-bold text-[#0879E8]">{job.category_name}</span>
              <h3 className="mt-0.5 line-clamp-2 text-sm font-extrabold text-[#07165B] sm:text-base">
                {job.title}
              </h3>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-[#FFF2B8] px-2.5 py-1 text-[10px] font-extrabold capitalize text-[#07165B] sm:text-xs">
            {job.employment_type.replace("_", " ")}
          </span>
        </div>

        <p className="mt-2.5 flex items-center gap-1.5 text-xs font-bold text-slate-700 sm:text-sm">
          <Briefcase className="h-3.5 w-3.5 text-[#FF6500]" />
          <span className="truncate">{job.company_name}</span>
          {job.employer_verified && <BadgeCheck className="h-4 w-4 shrink-0 text-[#0879E8]" />}
        </p>

        <p className="mt-1.5 line-clamp-2 text-xs text-slate-600">{job.description}</p>
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
        <span className="flex items-center gap-1 font-medium text-slate-500">
          <MapPin className="h-3.5 w-3.5 text-[#0879E8]" /> {job.city}, {job.state} • {job.experience_min_years}–
          {job.experience_max_years} yrs
        </span>
        <span className="font-extrabold text-[#FF6500]">{formatSalaryLPA(job.salary_min_inr, job.salary_max_inr)}</span>
      </div>
    </Link>
  );
}
