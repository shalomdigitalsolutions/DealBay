"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Award,
  BadgeCheck,
  BookOpen,
  Briefcase,
  ChevronRight,
  Code2,
  Coins,
  Globe,
  GraduationCap,
  HeartPulse,
  Laptop,
  LayoutGrid,
  Megaphone,
  Palette,
  PlayCircle,
  Sparkles,
  Target,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { api } from "@/lib/api";
import { DEMO_INSTRUCTORS } from "@/data/demo/education";
import { ModuleHeroBanner } from "@/components/modules/ModuleHeroBanner";
import { ModuleSearchBar } from "@/components/modules/ModuleSearchBar";
import { ModuleQuickActions } from "@/components/modules/ModuleQuickActions";
import { PromotionalBanner } from "@/components/modules/PromotionalBanner";
import { ModuleCategoryGrid } from "@/components/modules/ModuleCategoryGrid";
import { CourseCard } from "@/components/modules/CourseCard";
import type { Course } from "@/types/dealbay";

const EDUCATION_PROMO_SLIDES = [
  {
    id: "learn-future",
    titlePrefix: "Learn Skills for a",
    titleHighlight: "Better Future",
    ctaLabel: "Explore Courses",
    ctaHref: "#featured-courses",
    ctaStyle: "yellow" as const,
    image: "/images/banners/education-laptop-promo.jpg",
    imageAlt: "Online instructor on laptop with graduation cap and books",
    gradientClass: "from-[#0652B5] via-[#0879E8] to-[#4338CA]",
    highlights: ["Expert Trainers", "Flexible Learning", "Industry Relevant", "Certification", "Placement Support"],
  },
  {
    id: "career-certs",
    titlePrefix: "Get Certified &",
    titleHighlight: "Job Ready",
    ctaLabel: "Browse Programs",
    ctaHref: "/education/courses",
    ctaStyle: "yellow" as const,
    image: "/images/banners/education-students-hero.jpg",
    imageAlt: "Students celebrating certification success",
    gradientClass: "from-[#07165B] via-[#0879E8] to-[#6D28D9]",
    highlights: ["Live Doubt Sessions", "Capstone Projects", "Verified Certificates", "Mock Interviews", "Career Support"],
  },
];

const INSTRUCTOR_IMAGES: Record<number, string> = {
  601: "/images/education/courses/fullstack-course.png",
  602: "/images/education/courses/python-course.png",
  603: "/images/education/courses/java-enterprise.jpg",
  604: "/images/education/courses/ecommerce-growth.jpg",
  605: "/images/education/courses/edu-design.jpg",
  606: "/images/education/courses/edu-cloud.jpg",
};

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

  const quickActions = [
    {
      label: "All Courses",
      icon: <GraduationCap className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#E7F6FF] text-[#0879E8]",
      href: "#featured-courses",
    },
    {
      label: "Live Classes",
      icon: <PlayCircle className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#FFE4E6] text-[#E11D48]",
      href: "/education/courses",
    },
    {
      label: "Online Learning",
      icon: <Laptop className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#E7F6FF] text-[#0284C7]",
      href: "/dashboard/courses",
    },
    {
      label: "Certifications",
      icon: <Award className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#FFF2B8] text-[#D97706]",
      href: "/education/courses",
    },
    {
      label: "Career Training",
      icon: <UserPlus className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#F0E3FF] text-[#7E22CE]",
      href: "/education/instructors",
    },
    {
      label: "Job Placement",
      icon: <Briefcase className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#FFF2B8] text-[#FF6500]",
      href: "/jobs",
    },
  ];

  const courseCategories10 = [
    { label: "IT & Software", icon: <Code2 className="h-5 w-5 text-[#0879E8]" />, onClick: () => setCategory("web-development") },
    { label: "Business & Management", icon: <TrendingUp className="h-5 w-5 text-[#7E22CE]" />, onClick: () => setCategory("business-excel") },
    { label: "Health & Wellness", icon: <HeartPulse className="h-5 w-5 text-[#D81B7A]" />, onClick: () => setSearch("Health") },
    { label: "Digital Marketing", icon: <Megaphone className="h-5 w-5 text-[#E11D48]" />, onClick: () => setCategory("digital-marketing") },
    { label: "Finance & Investment", icon: <Coins className="h-5 w-5 text-[#D97706]" />, onClick: () => setSearch("Excel") },
    { label: "Design & Creativity", icon: <Palette className="h-5 w-5 text-[#9333EA]" />, onClick: () => setCategory("design") },
    { label: "Leadership & Personal Growth", icon: <Users className="h-5 w-5 text-[#FF6500]" />, onClick: () => setSearch("Career") },
    { label: "Academic Courses (10th, Inter, Degree)", icon: <BookOpen className="h-5 w-5 text-[#0284C7]" />, onClick: () => setCategory("python-data-science") },
    { label: "Language Courses", icon: <Globe className="h-5 w-5 text-[#EA580C]" />, onClick: () => setSearch("English") },
    { label: "More Courses", icon: <LayoutGrid className="h-5 w-5 text-[#0879E8]" />, href: "/education/courses" },
  ];

  const courses = coursesRes?.results || [];

  return (
    <div className="bg-[#F7F9FC] pb-10">
      {/* 1 & 2. Blue Education Hero Banner */}
      <ModuleHeroBanner
        theme="education"
        icon={<GraduationCap className="h-6 w-6 sm:h-8 sm:w-8" />}
        titlePrefix="Online Courses,"
        titleHighlight="Education & Training"
        subtitle="Learn • Upgrade Skills • Get Certified • Build Your Career"
        image="/images/banners/education-students-hero.jpg"
        imageAlt="Indian students learning on DealBay Education"
        ctaSlot={
          <>
            <Link href="/education/instructors" className="dealbay-btn-orange px-4 py-2 text-xs">
              Become an Instructor
            </Link>
            <Link href="/dashboard/courses" className="rounded-full bg-white px-4 py-2 text-xs font-extrabold text-[#07165B] hover:bg-[#FFD900]">
              My Learning
            </Link>
          </>
        }
      />

      {/* 3. Overlapping Search Bar */}
      <ModuleSearchBar
        value={search}
        onChange={setSearch}
        onSubmit={(val) => setSearch(val)}
        placeholder="Search for Courses, Certifications, Skills..."
      />

      {/* 4. Six Quick Actions */}
      <ModuleQuickActions items={quickActions} />

      {/* 5 & 6. Promotional Banner with Trust Highlights */}
      <PromotionalBanner slides={EDUCATION_PROMO_SLIDES} dotCount={3} />

      {/* 7. Browse by Course Category (5-Column Mobile Grid) */}
      <ModuleCategoryGrid
        title="Browse by Course Category"
        titleIcon={
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#0879E8] text-white">
            <LayoutGrid className="h-3.5 w-3.5" />
          </span>
        }
        viewAllHref="/education/courses"
        columns={5}
        items={courseCategories10}
      />

      {/* 8. Upgrade Your Skills Promotional Banner */}
      <section className="mx-auto mt-5 w-full max-w-7xl px-2.5 sm:mt-7 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#B4E0FF] bg-gradient-to-r from-[#EFF6FF] via-white to-[#F0E3FF] px-4 py-3.5 shadow-sm sm:px-6 sm:py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FFE4E6] text-[#E11D48] shadow-sm sm:h-12 sm:w-12">
              <Target className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-sm font-black text-[#07165B] sm:text-lg">Upgrade Your Skills</h2>
              <p className="text-xs font-extrabold text-[#4338CA] sm:text-sm">Grow Your Career</p>
            </div>
          </div>
          <Link
            href="#featured-courses"
            className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#FF7A00] to-[#FF5500] px-4 py-2 text-xs font-extrabold text-white shadow transition hover:brightness-110 sm:px-5 sm:py-2.5 sm:text-sm"
          >
            Start Learning Now <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Filters */}
      <section className="mx-auto mt-6 w-full max-w-7xl px-2.5 sm:px-6 lg:px-8">
        <div className="dealbay-card grid grid-cols-1 gap-3 p-3.5 sm:grid-cols-3 sm:p-4">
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
      </section>

      {/* 9. Featured Courses */}
      <section id="featured-courses" className="mx-auto mt-6 w-full max-w-7xl px-2.5 sm:mt-8 sm:px-6 lg:px-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-black text-[#07165B] sm:text-xl">Featured Courses</h2>
          <Link href="/education/courses" className="text-xs font-bold text-[#0879E8] hover:underline sm:text-sm">
            All Courses →
          </Link>
        </div>

        {isLoading ? (
          <p className="text-sm text-slate-500">Loading courses...</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {courses.map((c) => (
              <CourseCard key={c.id} course={c} />
            ))}
          </div>
        )}
      </section>

      {/* 10. Popular Instructors */}
      <section className="mx-auto mt-9 w-full max-w-7xl px-2.5 sm:px-6 lg:px-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-black text-[#07165B] sm:text-xl">Popular Instructors</h2>
          <Link href="/education/instructors" className="text-xs font-bold text-[#0879E8] hover:underline sm:text-sm">
            Join as Instructor →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          {DEMO_INSTRUCTORS.slice(0, 6).map((ins) => (
            <Link
              key={ins.id}
              href="/education/instructors"
              className="dealbay-card-hover flex flex-col justify-between p-3.5 sm:p-4"
            >
              <div className="flex items-center gap-2.5">
                <img
                  src={INSTRUCTOR_IMAGES[ins.id] || "/images/modules/education.png"}
                  alt={ins.display_name}
                  className="h-11 w-11 shrink-0 rounded-full border border-slate-200 object-cover"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <h3 className="truncate text-xs font-extrabold text-[#07165B] sm:text-sm">{ins.display_name}</h3>
                    <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#0879E8]" />
                  </div>
                  <p className="truncate text-[10.5px] font-semibold text-[#7E22CE]">{ins.city}</p>
                </div>
              </div>
              <p className="mt-2 line-clamp-2 text-[11px] font-semibold text-slate-700">{ins.headline}</p>
              <p className="mt-1 line-clamp-2 text-[10.5px] text-slate-500">{ins.bio}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* 11. Recommended Courses */}
      {courses.length > 0 && (
        <section className="mx-auto mt-9 w-full max-w-7xl px-2.5 sm:px-6 lg:px-8">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-base font-black text-[#07165B] sm:text-xl">
              <Sparkles className="h-4 w-4 text-[#7E22CE]" /> Recommended Courses
            </h2>
            <Link href="/education/courses" className="text-xs font-bold text-[#0879E8] hover:underline sm:text-sm">
              Explore Catalog →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {courses.slice(0, 3).map((c) => (
              <CourseCard key={`rec-${c.id}`} course={c} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
