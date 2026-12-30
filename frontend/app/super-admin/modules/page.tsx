"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Power, Save } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { StatusPill } from "@/components/admin/AdminPrimitives";
import { adminApi } from "@/lib/adminApi";
import { formatINR } from "@/lib/utilities";

interface ModItem {
  id: number;
  code: string;
  name: string;
  description: string;
  admin_route: string;
  is_active: boolean;
  commission_rate: string;
  total_listings: number;
  pending_approvals: number;
  total_users: number;
  revenue: number;
  assigned_admins: { admin_profile_id: number; name: string; email: string }[];
}

export default function SuperAdminModulesPage() {
  const [commissions, setCommissions] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["sa-modules"],
    queryFn: () => adminApi.get<{ results: ModItem[] }>("/admin-portal/super-admin/modules/"),
  });

  const updateModule = async (code: string, payload: Record<string, unknown>) => {
    setMsg("");
    await adminApi.patch(`/admin-portal/super-admin/modules/${code}/`, payload);
    setMsg(`Updated ${code} module successfully.`);
    refetch();
  };

  return (
    <AdminShell requireSuperAdmin pageTitle="Module Management">
      <div className="space-y-5">
        <div>
          <h2 className="text-xl font-black text-[#07165B]">Marketplace Modules Management</h2>
          <p className="text-xs text-slate-600 sm:text-sm">
            Enable/disable individual modules, configure commission percentages, and open module admin portals.
          </p>
        </div>

        {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-700">{msg}</div>}

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{[1, 2, 3, 4].map((i) => <div key={i} className="h-52 animate-pulse rounded-2xl bg-white" />)}</div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {(data?.results || []).map((m) => (
              <div key={m.code} className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-extrabold text-[#07165B]">{m.name}</h3>
                      <p className="mt-0.5 text-xs text-slate-500">{m.description}</p>
                    </div>
                    <StatusPill status={m.is_active ? "active" : "paused"} />
                  </div>

                  <div className="mt-4 grid grid-cols-4 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                    <div>
                      <p className="text-base font-black text-[#07165B]">{m.total_listings}</p>
                      <p className="text-[10px] font-bold text-slate-500">Listings</p>
                    </div>
                    <div>
                      <p className="text-base font-black text-[#FF6500]">{m.pending_approvals}</p>
                      <p className="text-[10px] font-bold text-slate-500">Pending</p>
                    </div>
                    <div>
                      <p className="text-base font-black text-[#0879E8]">{m.total_users}</p>
                      <p className="text-[10px] font-bold text-slate-500">Accounts</p>
                    </div>
                    <div>
                      <p className="text-sm font-black text-emerald-700">{formatINR(m.revenue)}</p>
                      <p className="text-[10px] font-bold text-slate-500">Revenue</p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2">
                      <label className="font-bold text-[#07165B]">Commission %:</label>
                      <input
                        type="number"
                        step="0.5"
                        value={commissions[m.code] ?? m.commission_rate}
                        onChange={(e) => setCommissions((prev) => ({ ...prev, [m.code]: e.target.value }))}
                        className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => updateModule(m.code, { commission_rate: Number(commissions[m.code] ?? m.commission_rate) })}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#E7F6FF] px-2.5 py-1 font-bold text-[#0879E8] hover:bg-[#0879E8] hover:text-white"
                      >
                        <Save className="h-3 w-3" /> Save
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => updateModule(m.code, { is_active: !m.is_active })}
                      className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-bold ${
                        m.is_active ? "bg-amber-50 text-amber-800 hover:bg-amber-100" : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      }`}
                    >
                      <Power className="h-3.5 w-3.5" /> {m.is_active ? "Pause Module" : "Activate"}
                    </button>
                  </div>

                  <p className="mt-3 text-xs text-slate-600">
                    Admin(s):{" "}
                    <strong className="text-[#07165B]">
                      {m.assigned_admins.length ? m.assigned_admins.map((a) => `${a.name} (${a.email})`).join(", ") : "None assigned"}
                    </strong>
                  </p>
                </div>

                <Link
                  href={m.admin_route}
                  className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#07165B] py-2.5 text-xs font-bold text-white hover:bg-[#0879E8]"
                >
                  Manage Module <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
