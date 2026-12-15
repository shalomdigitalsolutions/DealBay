"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { StatusBadge } from "@/components/common/StatusBadge";

export default function ManagementReportsPage() {
  const { data: logs } = useQuery({
    queryKey: ["admin-audit-logs"],
    queryFn: () => api.get<{ results: { id: number; actor_name: string; action: string; entity_type: string; entity_id: number; created_at: string }[] }>("/management/audit-logs/"),
  });

  const { data: tickets, refetch: refetchTickets } = useQuery({
    queryKey: ["admin-tickets"],
    queryFn: () => api.get<{ results: { id: number; user_name: string; subject: string; message: string; status: string }[] }>("/support-tickets/"),
  });

  const replyTicket = async (id: number) => {
    const reply = window.prompt("Enter admin response:");
    if (!reply) return;
    await api.post(`/support-tickets/${id}/reply/`, { admin_reply: reply, status: "resolved" });
    refetchTickets();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#123B63]">Support Tickets &amp; Audit Logs</h1>

      <div className="dealbay-card space-y-3 p-6">
        <h2 className="text-lg font-bold text-[#123B63]">Support Tickets</h2>
        {tickets?.results?.length ? (
          tickets.results.map((t) => (
            <div key={t.id} className="rounded-xl border border-slate-200 p-4 text-sm">
              <div className="flex items-center justify-between">
                <strong>#{t.id} {t.subject}</strong>
                <StatusBadge status={t.status} />
              </div>
              <p className="mt-1 text-xs text-slate-500">From: {t.user_name}</p>
              <p className="mt-1 text-slate-700">{t.message}</p>
              {t.status !== "resolved" && (
                <button onClick={() => replyTicket(t.id)} className="dealbay-btn-secondary mt-2 px-3 py-1 text-xs">
                  Reply &amp; Resolve
                </button>
              )}
            </div>
          ))
        ) : (
          <p className="text-sm text-slate-500">No support tickets.</p>
        )}
      </div>

      <div className="dealbay-card space-y-2 p-6">
        <h2 className="text-lg font-bold text-[#123B63]">Admin Audit Trail</h2>
        {logs?.results?.length ? (
          logs.results.map((l) => (
            <div key={l.id} className="flex flex-wrap items-center justify-between border-b border-slate-100 py-2 text-xs">
              <span>
                <strong>{l.actor_name || "System"}</strong> performed <code className="rounded bg-slate-100 px-1.5 py-0.5">{l.action}</code> on {l.entity_type} #{l.entity_id}
              </span>
              <span className="text-slate-400">{new Date(l.created_at).toLocaleString()}</span>
            </div>
          ))
        ) : (
          <p className="text-sm text-slate-500">No audit entries yet.</p>
        )}
      </div>
    </div>
  );
}
