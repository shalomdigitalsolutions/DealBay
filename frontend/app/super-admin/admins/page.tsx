"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { KeyRound, Plus, Power, Trash2, UserCog, X } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { StatusPill, TableToolbar } from "@/components/admin/AdminPrimitives";
import { adminApi } from "@/lib/adminApi";

interface AdminRow {
  id: number;
  admin_code: string;
  full_name: string;
  email: string;
  mobile: string;
  title: string;
  department: string;
  is_super_admin: boolean;
  is_active: boolean;
  activity_count: number;
  last_login_at: string | null;
  assignments: { module_code: string; module_name: string; permissions: string[] }[];
}

export default function SuperAdminAdminsPage() {
  const [search, setSearch] = useState("");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [resetId, setResetId] = useState<number | null>(null);
  const [newPassword, setNewPassword] = useState("");

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    mobile: "",
    password: "",
    title: "Module Administrator",
    module_code: "classifieds",
    permissions: ["view", "create", "edit", "approve", "reject", "delete"],
  });

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["sa-admins", search],
    queryFn: () =>
      adminApi.get<{
        results: AdminRow[];
        permissions: { code: string; name: string }[];
        modules: { code: string; name: string }[];
      }>(`/admin-portal/super-admin/admins/?search=${encodeURIComponent(search)}`),
  });

  const flash = (type: "ok" | "err", text: string) => {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 4000);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminApi.post("/admin-portal/super-admin/admins/", form);
      flash("ok", `Created module admin ${form.full_name} for ${form.module_code}.`);
      setCreateOpen(false);
      setForm({ ...form, full_name: "", email: "", mobile: "", password: "" });
      refetch();
    } catch (err: unknown) {
      flash("err", err instanceof Error ? err.message : "Could not create admin.");
    }
  };

  const toggleActive = async (a: AdminRow) => {
    try {
      await adminApi.patch(`/admin-portal/super-admin/admins/${a.id}/`, { is_active: !a.is_active });
      flash("ok", `${a.full_name} ${a.is_active ? "deactivated" : "activated"}.`);
      refetch();
    } catch (err: unknown) {
      flash("err", err instanceof Error ? err.message : "Failed.");
    }
  };

  const removeAdmin = async (a: AdminRow) => {
    if (!confirm(`Remove administrator access for ${a.full_name}?`)) return;
    try {
      await adminApi.delete(`/admin-portal/super-admin/admins/${a.id}/`);
      flash("ok", `Removed access for ${a.full_name}.`);
      refetch();
    } catch (err: unknown) {
      flash("err", err instanceof Error ? err.message : "Failed.");
    }
  };

  const handleResetPw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetId) return;
    try {
      await adminApi.post(`/admin-portal/super-admin/admins/${resetId}/reset-password/`, {
        new_password: newPassword,
      });
      flash("ok", "Admin password reset securely.");
      setResetId(null);
      setNewPassword("");
    } catch (err: unknown) {
      flash("err", err instanceof Error ? err.message : "Failed to reset password.");
    }
  };

  const perms = data?.permissions || [];
  const modules = data?.modules || [];

  return (
    <AdminShell requireSuperAdmin pageTitle="Admin Accounts & RBAC">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-black text-[#07165B]">
              <UserCog className="h-5 w-5 text-[#0879E8]" /> Admin Accounts &amp; Module Assignments
            </h2>
            <p className="text-xs text-slate-600 sm:text-sm">
              Create module admins, assign modules &amp; permissions, reset passwords, or revoke access.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FF6500] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:brightness-105"
          >
            <Plus className="h-4 w-4" /> Create Module Admin
          </button>
        </div>

        {msg && (
          <div className={`rounded-xl border px-4 py-2.5 text-xs font-bold ${msg.type === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-red-200 bg-red-50 text-red-700"}`}>
            {msg.text}
          </div>
        )}

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-4">
            <TableToolbar search={search} onSearchChange={setSearch} placeholder="Search admins by name, email or code..." />
          </div>

          {isLoading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading admin accounts...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Administrator</th>
                    <th className="px-4 py-3">Assigned Module</th>
                    <th className="px-4 py-3">Permissions</th>
                    <th className="px-4 py-3">Actions Logged</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Manage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data?.results || []).map((a) => (
                    <tr key={a.id} className="hover:bg-[#F7FBFF]">
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#07165B]">{a.full_name} <span className="text-[10px] text-[#0879E8]">({a.admin_code})</span></p>
                        <p className="text-[11px] text-slate-500">{a.email} • {a.mobile}</p>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#07165B]">
                        {a.is_super_admin ? (
                          <span className="rounded-full bg-[#07165B] px-2.5 py-0.5 text-[10.5px] font-bold text-[#FFD900]">ALL MODULES (Super)</span>
                        ) : (
                          a.assignments.map((as) => as.module_name).join(", ") || "Unassigned"
                        )}
                      </td>
                      <td className="px-4 py-3 text-[11px] text-slate-600">
                        {a.is_super_admin ? "Full Platform Access" : `${a.assignments[0]?.permissions?.length || 0} granted`}
                      </td>
                      <td className="px-4 py-3 font-bold text-[#07165B]">{a.activity_count}</td>
                      <td className="px-4 py-3"><StatusPill status={a.is_active ? "active" : "suspended"} /></td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setResetId(a.id)}
                            title="Reset Password"
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-[#0879E8] hover:bg-[#E7F6FF]"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                          </button>
                          {!a.is_super_admin && (
                            <>
                              <button
                                type="button"
                                onClick={() => toggleActive(a)}
                                title={a.is_active ? "Deactivate" : "Activate"}
                                className="rounded-lg border border-slate-200 bg-white p-1.5 text-amber-700 hover:bg-amber-50"
                              >
                                <Power className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeAdmin(a)}
                                title="Remove Admin Access"
                                className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-600 hover:text-white"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Create Admin Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#07165B]/55 p-4 backdrop-blur-sm">
          <form onSubmit={handleCreate} className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <button type="button" onClick={() => setCreateOpen(false)} className="absolute right-4 top-4 text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
            <h3 className="text-lg font-black text-[#07165B]">Create Module Admin Account</h3>
            <div className="mt-4 space-y-3 text-xs">
              <input required placeholder="Full Name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="dealbay-input" />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input required type="email" placeholder="Email Address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="dealbay-input" />
                <input required placeholder="10-digit Mobile" maxLength={10} value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value.replace(/\D/g, "") })} className="dealbay-input" />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input required type="password" minLength={8} placeholder="Initial Password (min 8)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="dealbay-input" />
                <select value={form.module_code} onChange={(e) => setForm({ ...form, module_code: e.target.value })} className="dealbay-input">
                  {modules.map((m) => <option key={m.code} value={m.code}>{m.name}</option>)}
                </select>
              </div>
              <input placeholder="Title / Designation" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="dealbay-input" />

              <div>
                <p className="mb-1.5 font-extrabold text-[#07165B]">Assign Permissions</p>
                <div className="flex flex-wrap gap-2">
                  {perms.map((p) => {
                    const checked = form.permissions.includes(p.code);
                    return (
                      <label key={p.code} className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-bold ${checked ? "border-[#0879E8] bg-[#E7F6FF] text-[#0879E8]" : "border-slate-200 text-slate-600"}`}>
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={checked}
                          onChange={() =>
                            setForm((prev) => ({
                              ...prev,
                              permissions: checked ? prev.permissions.filter((x) => x !== p.code) : [...prev.permissions, p.code],
                            }))
                          }
                        />
                        {p.name}
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setCreateOpen(false)} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold">Cancel</button>
              <button type="submit" className="rounded-full bg-[#FF6500] px-5 py-2 text-xs font-extrabold text-white">Create Admin</button>
            </div>
          </form>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#07165B]/55 p-4 backdrop-blur-sm">
          <form onSubmit={handleResetPw} className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-base font-black text-[#07165B]">Reset Admin Password</h3>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 8 chars)"
              className="dealbay-input mt-3"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setResetId(null)} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold">Cancel</button>
              <button type="submit" className="rounded-full bg-[#0879E8] px-5 py-2 text-xs font-bold text-white">Reset Password</button>
            </div>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
