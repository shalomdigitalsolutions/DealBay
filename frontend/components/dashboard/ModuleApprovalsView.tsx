"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { StatusBadge } from "@/components/common/StatusBadge";

interface Submission {
  id: number;
  owner_name: string;
  owner_email: string;
  module: string;
  target_type: string;
  target_id: number;
  title_snapshot: string;
  status: string;
  rejection_reason: string;
  submitted_at: string;
}

export function ModuleApprovalsView({
  defaultModule = "",
  title = "Listing & Verification Approvals",
}: {
  defaultModule?: string;
  title?: string;
}) {
  const [moduleFilter, setModuleFilter] = useState(defaultModule);
  const [statusFilter, setStatusFilter] = useState("pending_review");
  const [search, setSearch] = useState("");
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const qs = new URLSearchParams();
  if (moduleFilter) qs.set("module", moduleFilter);
  if (statusFilter) qs.set("status", statusFilter);
  if (search) qs.set("search", search);

  const { data, refetch, isLoading } = useQuery({
    queryKey: ["admin-approvals", moduleFilter, statusFilter, search],
    queryFn: () => api.get<{ results: Submission[] }>(`/management/approvals/?${qs.toString()}`),
  });

  const decide = async (id: number, action: "approve" | "reject" | "request-changes") => {
    setErr("");
    setMsg("");
    try {
      await api.post(`/management/approvals/${id}/${action}/`, {
        reason: notes[id] || "",
        note: notes[id] || "",
      });
      setMsg(`Submission #${id} updated (${action}).`);
      refetch();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Moderation action failed.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="dealbay-card p-6">
        <h1 className="text-2xl font-bold text-[#123B63]">{title}</h1>
        <p className="mt-1 text-xs text-slate-600">
          Every public listing and provider verification passes through this moderation queue. Admins cannot approve
          their own submissions.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title or owner..." className="dealbay-input" />
          <select value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)} className="dealbay-input">
            <option value="">All Modules</option>
            <option value="shopping">Shopping</option>
            <option value="b2b">B2B</option>
            <option value="jobs">Jobs</option>
            <option value="matrimony">Matrimony</option>
            <option value="services">Local Services</option>
            <option value="education">Education</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="dealbay-input">
            <option value="">All Statuses</option>
            <option value="pending_review">Pending Review</option>
            <option value="changes_requested">Changes Requested</option>
            <option value="published">Published</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      {msg && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}
      {err && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</div>}

      {isLoading ? (
        <p className="text-sm text-slate-500">Loading queue...</p>
      ) : (
        <div className="space-y-3">
          {data?.results?.length ? (
            data.results.map((item) => (
              <div key={item.id} className="dealbay-card space-y-3 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase text-[#1769AA]">
                      {item.module} • {item.target_type.replace("_", " ")} #{item.target_id}
                    </span>
                    <h2 className="text-base font-bold text-slate-900">{item.title_snapshot}</h2>
                    <p className="text-xs text-slate-500">
                      Owner: {item.owner_name} ({item.owner_email})
                    </p>
                  </div>
                  <StatusBadge status={item.status} />
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    value={notes[item.id] || ""}
                    onChange={(e) => setNotes((p) => ({ ...p, [item.id]: e.target.value }))}
                    placeholder="Reason / note (required for Reject or Request Changes)"
                    className="dealbay-input flex-1"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => decide(item.id, "approve")} className="dealbay-btn-primary px-4 py-2 text-xs">
                      Approve &amp; Publish
                    </button>
                    <button onClick={() => decide(item.id, "request-changes")} className="dealbay-btn-secondary px-3 py-2 text-xs">
                      Request Changes
                    </button>
                    <button
                      onClick={() => decide(item.id, "reject")}
                      className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="dealbay-card p-8 text-center text-sm text-slate-500">No items in this moderation filter.</div>
          )}
        </div>
      )}
    </div>
  );
}
