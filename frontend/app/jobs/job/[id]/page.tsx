"use client";

import React, { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Bookmark, Briefcase, MapPin, Send } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatSalaryLPA } from "@/lib/utilities";
import type { Job } from "@/types/dealbay";

export default function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [coverLetter, setCoverLetter] = useState("");
  const [resumeUrl, setResumeUrl] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const { data: job, isLoading } = useQuery({
    queryKey: ["job-detail", id],
    queryFn: () => api.get<Job>(`/jobs/listings/${id}/`, { skipAuth: true }),
  });

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await api.upload(file, "resumes", "document");
      setResumeUrl(url);
      await api.post("/jobs/resumes/", { title: file.name, file_url: url, is_default: true });
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Resume upload failed.");
    }
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return router.push(`/login?next=${encodeURIComponent(`/jobs/job/${id}`)}`);
    setErr("");
    setMsg("");
    try {
      await api.post("/jobs/applications/", {
        job: Number(id),
        cover_letter: coverLetter,
        resume_url_snapshot: resumeUrl,
      });
      setMsg("Application submitted! Track interview updates in Dashboard → My Applications.");
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Could not apply.");
    }
  };

  const handleSave = async () => {
    if (!user) return router.push(`/login?next=${encodeURIComponent(`/jobs/job/${id}`)}`);
    await api.post("/jobs/saved/", { job_id: Number(id) });
    setMsg("Job saved to your profile.");
  };

  if (isLoading) return <div className="dealbay-container py-10 text-sm text-slate-500">Loading job...</div>;
  if (!job) return <div className="dealbay-container py-10 text-sm text-red-600">Job not found.</div>;

  return (
    <div className="dealbay-container grid grid-cols-1 gap-8 py-10 lg:grid-cols-12">
      <div className="dealbay-card space-y-5 p-7 lg:col-span-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="rounded-full bg-[#EAF3FC] px-3 py-1 text-xs font-semibold text-[#1769AA]">{job.category_name}</span>
            <h1 className="mt-2 text-2xl font-extrabold text-[#123B63]">{job.title}</h1>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-slate-700">
              <Briefcase className="h-4 w-4 text-[#1769AA]" /> {job.company_name}
              {job.employer_verified && <BadgeCheck className="h-4 w-4 text-[#1769AA]" />}
            </p>
          </div>
          <button onClick={handleSave} className="dealbay-btn-secondary">
            <Bookmark className="h-4 w-4" /> Save Job
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#F7F9FC] p-4 text-sm sm:grid-cols-3">
          <div>
            <p className="text-xs text-slate-500">Location</p>
            <p className="flex items-center gap-1 font-semibold"><MapPin className="h-3.5 w-3.5 text-[#1769AA]" /> {job.city}, {job.state}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Salary Range</p>
            <p className="font-semibold text-[#123B63]">{formatSalaryLPA(job.salary_min_inr, job.salary_max_inr)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Experience</p>
            <p className="font-semibold">{job.experience_min_years}–{job.experience_max_years} Years</p>
          </div>
        </div>

        <div>
          <h2 className="text-base font-bold text-[#123B63]">Job Description</h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">{job.description}</p>
        </div>
        <div>
          <h2 className="text-base font-bold text-[#123B63]">Qualifications &amp; Skills</h2>
          <p className="mt-1 text-sm text-slate-700"><strong>Qualifications:</strong> {job.qualifications}</p>
          <p className="mt-1 text-sm text-slate-700"><strong>Skills:</strong> {job.skills_required}</p>
        </div>
      </div>

      <form onSubmit={handleApply} className="dealbay-card h-fit space-y-4 p-6 lg:col-span-4">
        <h2 className="text-lg font-bold text-[#123B63]">Apply for this Role</h2>
        {msg && <div className="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-700">{msg}</div>}
        {err && <div className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{err}</div>}
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Upload Resume (PDF/DOCX)</label>
          <input type="file" onChange={handleResumeUpload} className="text-xs text-slate-600" />
          {resumeUrl && <p className="mt-1 text-xs text-emerald-700">Resume attached.</p>}
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Cover Note</label>
          <textarea
            rows={4}
            value={coverLetter}
            onChange={(e) => setCoverLetter(e.target.value)}
            placeholder="Highlight your relevant experience and notice period..."
            className="dealbay-input"
          />
        </div>
        <button type="submit" className="dealbay-btn-primary w-full">
          <Send className="h-4 w-4" /> Submit Application
        </button>
      </form>
    </div>
  );
}
