"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Award, PlayCircle } from "lucide-react";
import { api } from "@/lib/api";

interface Enrollment {
  id: number;
  course: number;
  course_title: string;
  instructor_name: string;
  progress_percent: number;
  certificate?: { certificate_code: string; issued_at: string };
}

export default function DashboardCoursesPage() {
  const { data } = useQuery({
    queryKey: ["my-enrollments"],
    queryFn: () => api.get<{ results: Enrollment[] }>("/education/enrollments/"),
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#123B63]">My Learning &amp; Certificates</h1>
        <Link href="/education" className="dealbay-btn-secondary">Browse Courses</Link>
      </div>

      <div className="space-y-4">
        {data?.results?.length ? (
          data.results.map((enr) => (
            <div key={enr.id} className="dealbay-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold text-slate-900">{enr.course_title}</h2>
                  <p className="text-xs text-slate-500">Instructor: {enr.instructor_name}</p>
                </div>
                <Link href={`/education/course/${enr.course}`} className="dealbay-btn-primary px-4 py-2 text-xs">
                  <PlayCircle className="h-4 w-4" /> Continue Learning
                </Link>
              </div>
              <div className="mt-4">
                <div className="flex justify-between text-xs font-semibold text-slate-600">
                  <span>Progress</span>
                  <span>{enr.progress_percent}%</span>
                </div>
                <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full bg-[#1769AA]" style={{ width: `${enr.progress_percent}%` }} />
                </div>
              </div>
              {enr.certificate && (
                <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                  <Award className="h-4 w-4" /> Certificate Issued: {enr.certificate.certificate_code}
                </div>
              )}
            </div>
          ))
        ) : (
          <div className="dealbay-card p-8 text-center text-sm text-slate-500">
            You have not enrolled in any courses yet.
          </div>
        )}
      </div>
    </div>
  );
}
