"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { StatusBadge } from "@/components/common/StatusBadge";
import type { UserSummary } from "@/types/dealbay";

interface RoleReq {
  id: number;
  user_name: string;
  user_email: string;
  role_code: string;
  role_name: string;
  status: string;
  notes: string;
}

export default function ManagementUsersPage() {
  const [search, setSearch] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const { data: usersRes, refetch: refetchUsers } = useQuery({
    queryKey: ["admin-users", search],
    queryFn: () => api.get<{ results: UserSummary[] }>(`/management/users/?search=${encodeURIComponent(search)}`),
  });

  const { data: roleReqs, refetch: refetchRoles } = useQuery({
    queryKey: ["admin-role-requests"],
    queryFn: () => api.get<{ results: RoleReq[] }>("/management/role-requests/?status=pending"),
  });

  const userAction = async (id: number, action: string) => {
    setErr("");
    setMsg("");
    try {
      await api.post(`/management/users/${id}/action/`, { action });
      setMsg(`User #${id} ${action} completed.`);
      refetchUsers();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Action failed.");
    }
  };

  const roleDecision = async (id: number, decision: "approve" | "reject") => {
    await api.post(`/management/role-requests/${id}/decision/`, { decision });
    setMsg(`Role request ${decision}d.`);
    refetchRoles();
    refetchUsers();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#123B63]">User &amp; Role Management</h1>
      {msg && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}
      {err && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</div>}

      {roleReqs && roleReqs.results.length > 0 && (
        <div className="dealbay-card space-y-3 p-6">
          <h2 className="text-lg font-bold text-[#123B63]">Pending Role Verification Requests</h2>
          {roleReqs.results.map((rr) => (
            <div key={rr.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-4 text-sm">
              <div>
                <strong>{rr.user_name}</strong> ({rr.user_email}) requested <strong>{rr.role_name}</strong>
                {rr.notes && <p className="text-xs text-slate-500">Note: {rr.notes}</p>}
              </div>
              <div className="flex gap-2">
                <button onClick={() => roleDecision(rr.id, "approve")} className="dealbay-btn-primary px-3 py-1.5 text-xs">Approve</button>
                <button onClick={() => roleDecision(rr.id, "reject")} className="rounded-lg border border-red-200 px-3 py-1.5 text-xs text-red-600">Reject</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="dealbay-card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-[#123B63]">All Registered Users</h2>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email, mobile..." className="dealbay-input max-w-xs" />
        </div>
        <div className="space-y-3">
          {usersRes?.results?.map((u) => (
            <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-sm">
              <div>
                <p className="font-bold text-slate-900">{u.full_name}</p>
                <p className="text-xs text-slate-500">{u.email} • {u.mobile}</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {u.approved_roles.map((r) => (
                    <span key={r} className="rounded bg-[#EAF3FC] px-2 py-0.5 text-[10px] font-semibold text-[#1769AA]">{r}</span>
                  ))}
                  {u.is_suspended && <StatusBadge status="rejected" />}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {!u.is_verified && (
                  <button onClick={() => userAction(u.id, "verify")} className="dealbay-btn-secondary px-3 py-1 text-xs">Verify</button>
                )}
                {u.is_suspended ? (
                  <button onClick={() => userAction(u.id, "restore")} className="dealbay-btn-primary px-3 py-1 text-xs">Restore</button>
                ) : (
                  <button onClick={() => userAction(u.id, "suspend")} className="rounded-lg border border-red-200 px-3 py-1 text-xs text-red-600">Suspend</button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
