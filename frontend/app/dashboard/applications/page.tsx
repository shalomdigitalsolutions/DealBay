"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { StatusBadge } from "@/components/common/StatusBadge";

interface JobApp {
  id: number;
  job_title: string;
  company_name: string;
  job_city: string;
  applicant_name: string;
  applicant_email: string;
  cover_letter: string;
  status: string;
  interview_notes: string;
}

export default function DashboardApplicationsPage() {
  const [role, setRole] = useState<"applicant" | "employer">("applicant");
  const [msg, setMsg] = useState("");

  const { data, refetch } = useQuery({
    queryKey: ["my-job-apps", role],
    queryFn: () => api.get<{ results: JobApp[] }>(`/jobs/applications/?role=${role}`),
  });

  const updateStatus = async (id: number, statusVal: string) => {
    await api.post(`/jobs/applications/${id}/status/`, { status: statusVal });
    setMsg(`Candidate updated to ${statusVal}.`);
    refetch();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-[#123B63]">Jobs &amp; Applications</h1>
        <div className="flex gap-2">
          <button onClick={() => setRole("applicant")} className={role === "applicant" ? "dealbay-btn-primary" : "dealbay-btn-secondary"}>
            Applied Jobs
          </button>
          <button onClick={() => setRole("employer")} className={role === "employer" ? "dealbay-btn-primary" : "dealbay-btn-secondary"}>
            Employer Candidates
          </button>
        </div>
      </div>

      {msg && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      <div className="space-y-3">
        {data?.results?.length ? (
          data.results.map((a) => (
            <div key={a.id} className="dealbay-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-bold text-slate-900">{a.job_title}</h2>
                  <p className="text-xs text-slate-500">
                    {role === "employer" ? `${a.applicant_name} (${a.applicant_email})` : `${a.company_name} • ${a.job_city}`}
                  </p>
                </div>
                <StatusBadge status={a.status} />
              </div>
              {a.cover_letter && <p className="mt-2 text-sm text-slate-600">{a.cover_letter}</p>}
              {role === "employer" && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {["under_review", "shortlisted", "interview", "selected", "rejected"].map((st) => (
                    <button
                      key={st}
                      onClick={() => updateStatus(a.id, st)}
                      className="dealbay-btn-secondary px-3 py-1 text-xs capitalize"
                    >
                      {st.replace("_", " ")}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))
        ) : (
          <div className="dealbay-card p-8 text-center text-sm text-slate-500">No applications found.</div>
        )}
      </div>
    </div>
  );
}
