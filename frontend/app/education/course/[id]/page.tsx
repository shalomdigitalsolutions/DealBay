"use client";

import React, { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Award, BadgeCheck, CheckCircle2, Lock, PlayCircle } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatINR, resolveMediaUrl } from "@/lib/utilities";
import type { Course } from "@/types/dealbay";

export default function CourseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [selectedQuizAnswer, setSelectedQuizAnswer] = useState<Record<number, number>>({});
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [enrolling, setEnrolling] = useState(false);

  const { data: course, isLoading, refetch } = useQuery({
    queryKey: ["course-detail", id, user?.id],
    queryFn: () => api.get<Course>(`/education/courses/${id}/`),
  });

  const handleEnroll = async () => {
    if (!user) return router.push(`/login?next=${encodeURIComponent(`/education/course/${id}`)}`);
    if (!course) return;
    setErr("");
    setMsg("");
    setEnrolling(true);
    try {
      if (Number(course.price) > 0) {
        const pay = await api.post<{ razorpay: { order_id: string } }>("/payments/create/", {
          module: "education",
          target_type: "course",
          target_id: course.id,
        });
        await api.post("/payments/verify/", {
          razorpay_order_id: pay.razorpay.order_id,
          sandbox_confirm: true,
        });
      } else {
        await api.post("/education/enrollments/", { course: course.id });
      }
      await refetch();
      setMsg("Enrolled successfully! Protected lessons are now unlocked.");
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Enrollment failed.");
    } finally {
      setEnrolling(false);
    }
  };

  const handleCompleteLesson = async (lessonId: number) => {
    setErr("");
    setMsg("");
    try {
      const res = await api.post<{ progress_percent: number; certificate?: { certificate_code: string } }>(
        `/education/lessons/${lessonId}/complete/`,
        { quiz_answer_index: selectedQuizAnswer[lessonId] }
      );
      if (res.certificate) {
        setMsg(`Lesson completed! Course 100% done — Certificate issued: ${res.certificate.certificate_code}`);
      } else {
        setMsg(`Lesson marked complete! Progress: ${res.progress_percent}%`);
      }
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Could not complete lesson.");
    }
  };

  if (isLoading) return <div className="dealbay-container py-10 text-sm text-slate-500">Loading course...</div>;
  if (!course) return <div className="dealbay-container py-10 text-sm text-red-600">Course not found.</div>;

  return (
    <div className="dealbay-container py-8">
      <div className="dealbay-card grid grid-cols-1 gap-8 p-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <img
            src={resolveMediaUrl(course.thumbnail_url, "/images/modules/education.png")}
            alt={course.title}
            className="aspect-[16/10] w-full rounded-2xl object-cover"
          />
        </div>
        <div className="space-y-3 lg:col-span-7">
          <span className="rounded-full bg-[#EAF3FC] px-3 py-1 text-xs font-semibold text-[#1769AA]">{course.category_name}</span>
          <h1 className="text-2xl font-extrabold text-[#123B63]">{course.title}</h1>
          <p className="text-sm text-slate-600">{course.subtitle}</p>
          <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
            Instructor: {course.instructor_name}
            {course.instructor_verified && <BadgeCheck className="h-4 w-4 text-[#1769AA]" />}
          </p>
          <p className="text-sm leading-relaxed text-slate-700">{course.description}</p>
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <span className="text-2xl font-extrabold text-[#123B63]">{formatINR(course.price)}</span>
            {course.is_enrolled ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" /> Enrolled
              </span>
            ) : (
              <button onClick={handleEnroll} disabled={enrolling} className="dealbay-btn-primary">
                {enrolling ? "Processing..." : Number(course.price) > 0 ? "Purchase & Enroll" : "Enroll Free"}
              </button>
            )}
            {course.has_certificate && (
              <span className="flex items-center gap-1 text-xs font-semibold text-slate-600">
                <Award className="h-4 w-4 text-[#1769AA]" /> Includes DealBay Certificate
              </span>
            )}
          </div>
          {msg && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}
          {err && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</div>}
        </div>
      </div>

      {/* Curriculum */}
      <div className="mt-8 space-y-4">
        <h2 className="text-xl font-bold text-[#123B63]">Course Modules &amp; Lessons</h2>
        {course.modules?.map((mod) => (
          <div key={mod.id} className="dealbay-card p-5">
            <h3 className="text-base font-bold text-[#123B63]">{mod.title}</h3>
            <div className="mt-3 space-y-3">
              {mod.lessons.map((les) => {
                const unlocked = course.is_enrolled || les.is_free_preview;
                return (
                  <div key={les.id} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {unlocked ? (
                          <PlayCircle className="h-4 w-4 text-[#1769AA]" />
                        ) : (
                          <Lock className="h-4 w-4 text-slate-400" />
                        )}
                        <span className="font-semibold text-slate-900">{les.title}</span>
                        {les.is_free_preview && (
                          <span className="rounded-full bg-[#EAF3FC] px-2 py-0.5 text-[10px] font-bold text-[#1769AA]">
                            Free Preview
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-slate-500">{les.duration_minutes} mins</span>
                    </div>

                    {unlocked ? (
                      <div className="mt-3 space-y-3 border-t border-slate-100 pt-3 text-sm text-slate-700">
                        <p>{les.content}</p>
                        {les.quiz_question && les.quiz_options?.length > 0 && (
                          <div className="rounded-xl bg-[#F7F9FC] p-3">
                            <p className="text-xs font-bold text-[#123B63]">Quick Quiz: {les.quiz_question}</p>
                            <div className="mt-2 space-y-1.5">
                              {les.quiz_options.map((opt, idx) => (
                                <label key={idx} className="flex cursor-pointer items-center gap-2 text-xs">
                                  <input
                                    type="radio"
                                    name={`quiz-${les.id}`}
                                    checked={selectedQuizAnswer[les.id] === idx}
                                    onChange={() => setSelectedQuizAnswer((prev) => ({ ...prev, [les.id]: idx }))}
                                  />
                                  <span>{opt}</span>
                                </label>
                              ))}
                            </div>
                          </div>
                        )}
                        {course.is_enrolled && (
                          <button onClick={() => handleCompleteLesson(les.id)} className="dealbay-btn-secondary px-4 py-1.5 text-xs">
                            Mark Lesson Complete
                          </button>
                        )}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-slate-500">Enroll in this course to access lesson materials and quizzes.</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
