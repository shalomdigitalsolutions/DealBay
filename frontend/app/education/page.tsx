"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Award, BadgeCheck, Clock, GraduationCap, Star } from "lucide-react";
import { api } from "@/lib/api";
import { formatINR, resolveMediaUrl } from "@/lib/utilities";
import type { Course } from "@/types/dealbay";

export default function EducationPage() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [level, setLevel] = useState("");

  const { data: categories } = useQuery({
    queryKey: ["education-categories"],
    queryFn: () => api.get<{ id: number; name: string; slug: string }[]>("/education/categories/", { skipAuth: true }),
  });

  const qs = new URLSearchParams();
  if (search) qs.set("search", search);
  if (category) qs.set("category", category);
  if (level) qs.set("level", level);

  const { data: coursesRes, isLoading } = useQuery({
    queryKey: ["education-courses", search, category, level],
    queryFn: () => api.get<{ results: Course[] }>(`/education/courses/?${qs.toString()}`, { skipAuth: true }),
  });

  return (
    <div className="dealbay-container py-8">
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-[#EAF3FC] p-6 sm:flex-row sm:items-center">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#1769AA]">DealBay Academy</span>
          <h1 className="mt-1 text-2xl font-extrabold text-[#123B63]">Digital Skills &amp; Career Training</h1>
          <p className="mt-1 text-sm text-slate-600">Practical Python, Full Stack Web, Digital Marketing &amp; Design courses with certificates.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/education/instructors" className="dealbay-btn-primary">Become an Instructor</Link>
          <Link href="/dashboard/courses" className="dealbay-btn-secondary bg-white">My Learning</Link>
        </div>
      </div>

      <div className="dealbay-card mt-6 grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search courses..." className="dealbay-input" />
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="dealbay-input">
          <option value="">All Categories</option>
          {categories?.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
        </select>
        <select value={level} onChange={(e) => setLevel(e.target.value)} className="dealbay-input">
          <option value="">All Levels</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>
      </div>

      {isLoading ? (
        <p className="mt-8 text-sm text-slate-500">Loading courses...</p>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {coursesRes?.results?.map((c) => (
            <Link key={c.id} href={`/education/course/${c.id}`} className="dealbay-card-hover flex flex-col justify-between overflow-hidden">
              <div>
                <img
                  src={resolveMediaUrl(c.thumbnail_url, "/images/modules/education.png")}
                  alt={c.title}
                  className="aspect-[16/10] w-full object-cover"
                />
                <div className="p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#1769AA]">{c.category_name}</span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700">
                      <Star className="h-3 w-3 fill-amber-500 text-amber-500" /> {c.rating_avg}
                    </span>
                  </div>
                  <h2 className="mt-1 font-bold text-slate-900">{c.title}</h2>
                  <p className="mt-1 flex items-center gap-1 text-xs font-medium text-slate-600">
                    <GraduationCap className="h-3.5 w-3.5 text-[#1769AA]" /> {c.instructor_name}
                    {c.instructor_verified && <BadgeCheck className="h-3.5 w-3.5 text-[#1769AA]" />}
                  </p>
                  <div className="mt-3 flex items-center gap-4 text-xs text-slate-500">
                    <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {c.duration_hours} hrs</span>
                    <span className="capitalize">{c.level}</span>
                    {c.has_certificate && <span className="flex items-center gap-1 text-emerald-700"><Award className="h-3.5 w-3.5" /> Certificate</span>}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 p-4">
                <span className="text-lg font-extrabold text-[#123B63]">{formatINR(c.price)}</span>
                <span className="text-xs font-semibold text-[#1769AA]">View Curriculum →</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
