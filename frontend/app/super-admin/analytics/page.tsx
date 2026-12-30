"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { BarChartCard, StatCard } from "@/components/admin/AdminPrimitives";
import { adminApi } from "@/lib/adminApi";
import { formatINR } from "@/lib/utilities";

interface AnalyticsData {
  modules: { code: string; name: string; total_listings: number; pending_approvals: number; total_users: number; revenue: number }[];
  activity_by_action: { action: string; count: number }[];
  totals: { orders: number; bookings: number; applications: number; enrollments: number; payments: number; revenue_inr: string };
}

const EXPORTS = [
  { key: "users", label: "Users CSV" },
  { key: "products", label: "Shopping Products CSV" },
  { key: "classifieds", label: "Classifieds CSV" },
  { key: "jobs", label: "Jobs CSV" },
  { key: "payments", label: "Payments CSV" },
  { key: "activity-logs", label: "Admin Activity Logs CSV" },
];

export default function SuperAdminAnalyticsPage() {
  const [msg, setMsg] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["sa-analytics"],
    queryFn: () => adminApi.get<AnalyticsData>("/admin-portal/super-admin/analytics/"),
  });

  const handleExport = async (key: string) => {
    try {
      await adminApi.downloadCsv(key);
      setMsg(`Downloaded dealbay-${key}.csv`);
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : "Export failed.");
    }
  };

  return (
    <AdminShell requireSuperAdmin pageTitle="Analytics & Report Exports">
      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-black text-[#07165B]">Export Platform Reports (CSV)</h2>
          <p className="mt-0.5 text-xs text-slate-600">All downloads pull live records directly from the DealBay database and record an audit log.</p>
          {msg && <p className="mt-2 text-xs font-bold text-emerald-700">{msg}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {EXPORTS.map((ex) => (
              <button
                key={ex.key}
                type="button"
                onClick={() => handleExport(ex.key)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#0879E8]/30 bg-[#E7F6FF] px-4 py-2 text-xs font-bold text-[#07165B] transition hover:bg-[#0879E8] hover:text-white"
              >
                <Download className="h-3.5 w-3.5" /> {ex.label}
              </button>
            ))}
          </div>
        </div>

        {isLoading || !data ? (
          <div className="h-64 animate-pulse rounded-2xl bg-white" />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
              <StatCard label="Revenue" value={formatINR(data.totals.revenue_inr)} accent="green" />
              <StatCard label="Payments" value={data.totals.payments} accent="blue" />
              <StatCard label="Orders" value={data.totals.orders} accent="navy" />
              <StatCard label="Bookings" value={data.totals.bookings} accent="orange" />
              <StatCard label="Job Apps" value={data.totals.applications} accent="blue" />
              <StatCard label="Enrollments" value={data.totals.enrollments} accent="green" />
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <BarChartCard title="Revenue by Module" items={data.modules.map((m) => ({ label: m.name, value: m.revenue }))} color="#FF6500" formatValue={(v) => formatINR(v)} />
              <BarChartCard title="Listings by Module" items={data.modules.map((m) => ({ label: m.name, value: m.total_listings }))} color="#0879E8" />
            </div>

            <BarChartCard
              title="Top Administrative Actions Logged"
              subtitle="Recorded in admin_activity_logs"
              items={data.activity_by_action.map((a) => ({ label: a.action.replace(/_/g, " "), value: a.count }))}
              color="#07165B"
            />
          </>
        )}
      </div>
    </AdminShell>
  );
}
