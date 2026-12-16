"use client";

import React from "react";
import Link from "next/link";
import { Award, BadgeCheck, Clock, GraduationCap, Star } from "lucide-react";
import { formatINR, resolveMediaUrl } from "@/lib/utilities";
import type { Course } from "@/types/dealbay";

export function CourseCard({ course }: { course: Course }) {
  return (
    <Link
      href={`/education/course/${course.id}`}
      className="dealbay-card-hover flex flex-col justify-between overflow-hidden"
    >
      <div>
        <img
          src={resolveMediaUrl(course.thumbnail_url, "/images/modules/education.png")}
          alt={course.title}
          className="aspect-[16/10] w-full object-cover"
        />
        <div className="p-3.5 sm:p-5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="truncate rounded-full bg-[#E7F6FF] px-2.5 py-0.5 text-[10px] font-bold text-[#0879E8] sm:text-[11px]">
              {course.category_name}
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FFF2B8] px-2 py-0.5 text-[10px] font-bold text-[#07165B] sm:text-xs">
              <Star className="h-3 w-3 fill-[#FF6500] text-[#FF6500]" /> {course.rating_avg}
            </span>
          </div>

          <h3 className="mt-2 line-clamp-2 text-xs font-extrabold text-[#07165B] sm:text-base">{course.title}</h3>
          <p className="mt-1 flex items-center gap-1 truncate text-[11px] font-semibold text-slate-600 sm:text-xs">
            <GraduationCap className="h-3.5 w-3.5 shrink-0 text-[#0879E8]" />
            <span className="truncate">{course.instructor_name}</span>
            {course.instructor_verified && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#0879E8]" />}
          </p>

          <div className="mt-2.5 flex flex-wrap items-center gap-2.5 text-[10.5px] text-slate-500 sm:text-xs">
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3 text-[#0879E8]" /> {course.duration_hours} hrs
            </span>
            <span className="capitalize">{course.level}</span>
            {course.has_certificate && (
              <span className="flex items-center gap-1 font-semibold text-emerald-700">
                <Award className="h-3 w-3" /> Certificate
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-slate-100 px-3.5 py-3 sm:px-5">
        <span className="text-sm font-black text-[#07165B] sm:text-lg">{formatINR(course.price)}</span>
        <span className="text-[11px] font-extrabold text-[#0879E8] sm:text-xs">View Course →</span>
      </div>
    </Link>
  );
}
