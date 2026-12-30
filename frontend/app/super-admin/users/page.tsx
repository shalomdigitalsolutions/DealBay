"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ShieldCheck, Trash2, UserCheck, UserX } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { PaginationBar, ReasonModal, StatusPill, TableToolbar } from "@/components/admin/AdminPrimitives";
import { adminApi } from "@/lib/adminApi";

interface UserRow {
  id: number;
  full_name: string;
  email: string;
  mobile: string;
  city: string;
  is_verified: boolean;
  is_suspended: boolean;
  is_active: boolean;
  roles: string[];
  created_at: string;
}

export default function SuperAdminUsersPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [msg, setMsg] = useState("");
  const [suspendTarget, setSuspendTarget] = useState<UserRow | null>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["sa-users", search, status, page],
    queryFn: () =>
      adminApi.get<{ results: UserRow[]; meta: { page: number; total: number; total_pages: number } }>(
        `/admin-portal/super-admin/users/?search=${encodeURIComponent(search)}&status=${status}&page=${page}`
      ),
  });

  const doAction = async (id: number, action: string, reason = "") => {
    setMsg("");
    await adminApi.post(`/admin-portal/super-admin/users/${id}/action/`, { action, reason });
    setMsg(`User ${action} completed.`);
    refetch();
  };

  return (
    <AdminShell requireSuperAdmin pageTitle="Global User Management">
      <div className="space-y-5">
        <div>
          <h2 className="text-xl font-black text-[#07165B]">All Platform Users</h2>
          <p className="text-xs text-slate-600 sm:text-sm">Search, verify, suspend, restore, or remove registered DealBay India users.</p>
        </div>

        {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-700">{msg}</div>}

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-4">
            <TableToolbar
              search={search}
              onSearchChange={(v) => { setSearch(v); setPage(1); }}
              placeholder="Search name, email or mobile..."
              rightSlot={
                <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-[#07165B]">
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="verified">Verified</option>
                  <option value="suspended">Suspended</option>
                </select>
              }
            />
          </div>

          {isLoading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading users...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">City</th>
                    <th className="px-4 py-3">Roles</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data?.results || []).map((u) => (
                    <tr key={u.id} className="hover:bg-[#F7FBFF]">
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#07165B]">{u.full_name}</p>
                        <p className="text-[11px] text-slate-500">{u.email} • {u.mobile}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{u.city || "—"}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {u.roles.slice(0, 3).map((r) => (
                            <span key={r} className="rounded-full bg-[#E7F6FF] px-2 py-0.5 text-[10px] font-bold text-[#0879E8]">
                              {r.replace(/_/g, " ")}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill status={u.is_suspended ? "suspended" : u.is_verified ? "verified" : "active"} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          {!u.is_verified && (
                            <button type="button" onClick={() => doAction(u.id, "verify")} className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 font-bold text-emerald-700 hover:bg-emerald-600 hover:text-white">
                              <ShieldCheck className="h-3 w-3" /> Verify
                            </button>
                          )}
                          {u.is_suspended ? (
                            <button type="button" onClick={() => doAction(u.id, "restore")} className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-[#E7F6FF] px-2 py-1 font-bold text-[#0879E8]">
                              <UserCheck className="h-3 w-3" /> Restore
                            </button>
                          ) : (
                            <button type="button" onClick={() => setSuspendTarget(u)} className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 font-bold text-amber-800">
                              <UserX className="h-3 w-3" /> Suspend
                            </button>
                          )}
                          <button type="button" onClick={() => { if (confirm(`Delete ${u.email}?`)) doAction(u.id, "delete"); }} className="rounded-lg border border-red-200 bg-red-50 p-1 text-red-600 hover:bg-red-600 hover:text-white">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {data?.meta && (
            <PaginationBar page={data.meta.page} totalPages={data.meta.total_pages} total={data.meta.total} onPageChange={setPage} />
          )}
        </div>
      </div>

      <ReasonModal
        open={Boolean(suspendTarget)}
        title={`Suspend ${suspendTarget?.full_name || ""}`}
        placeholder="Reason for suspension..."
        confirmLabel="Suspend User"
        onClose={() => setSuspendTarget(null)}
        onConfirm={(reason) => suspendTarget && doAction(suspendTarget.id, "suspend", reason)}
      />
    </AdminShell>
  );
}
