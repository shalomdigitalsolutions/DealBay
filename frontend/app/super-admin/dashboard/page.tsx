"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowRight,
  Briefcase,
  Building2,
  CheckSquare,
  Flag,
  GraduationCap,
  HeartHandshake,
  IndianRupee,
  Package,
  ShieldCheck,
  Tag,
  UserCog,
  Users,
  Wrench,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { BarChartCard, StatCard, StatusPill } from "@/components/admin/AdminPrimitives";
import { adminApi } from "@/lib/adminApi";
import { formatINR } from "@/lib/utilities";

interface OverviewResponse {
  kpis: {
    total_users: number;
    active_users: number;
    total_module_admins: number;
    total_products: number;
    total_classifieds: number;
    total_b2b_businesses: number;
    total_job_postings: number;
    total_matrimony_profiles: number;
    total_service_providers: number;
    total_courses: number;
    total_revenue: string;
    pending_approvals: number;
    open_reports: number;
    open_tickets: number;
  };
  modules: {
    code: string;
    name: string;
    admin_route: string;
    is_active: boolean;
    commission_rate: string;
    total_listings: number;
    pending_approvals: number;
    total_users: number;
    revenue: number;
    assigned_admins: string[];
  }[];
  recent_activity: {
    id: number;
    actor_name: string;
    module_code: string;
    action: string;
    description: string;
    created_at: string;
  }[];
  user_growth: { label: string; count: number }[];
}

export default function SuperAdminDashboardPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["sa-overview"],
    queryFn: () => adminApi.get<OverviewResponse>("/admin-portal/super-admin/overview/"),
  });

  if (isLoading) {
    return (
      <AdminShell requireSuperAdmin pageTitle="Super Admin Dashboard">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      </AdminShell>
    );
  }

  if (error || !data) {
    return (
      <AdminShell requireSuperAdmin pageTitle="Super Admin Dashboard">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm font-bold text-red-700">
          {error instanceof Error ? error.message : "Failed to load Super Admin dashboard."}
        </div>
      </AdminShell>
    );
  }

  const k = data.kpis;

  return (
    <AdminShell requireSuperAdmin pageTitle="Super Admin Dashboard">
      <div className="space-y-6">
        {/* Welcome Hero */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#07165B] via-[#0A2C80] to-[#0879E8] p-6 text-white shadow-md sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFD900] px-3 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wider text-[#07165B]">
              <ShieldCheck className="h-3.5 w-3.5" /> Live Database Telemetry
            </span>
            <h2 className="mt-2.5 text-2xl font-black">DealBay India Command Center</h2>
            <p className="mt-1 text-xs text-blue-100 sm:text-sm">
              Centralized oversight across all 7 marketplace modules, administrators, approvals &amp; revenue.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/super-admin/admins" className="rounded-full bg-[#FF6500] px-4 py-2 text-xs font-extrabold text-white hover:brightness-110">
              Manage Admins
            </Link>
            <Link href="/super-admin/analytics" className="rounded-full bg-white/15 px-4 py-2 text-xs font-extrabold text-white hover:bg-white/25">
              Export Reports
            </Link>
          </div>
        </div>

        {/* All Platform KPIs */}
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-5">
          <StatCard label="Registered Users" value={k.total_users} sub={`${k.active_users} active`} accent="navy" icon={<Users className="h-4 w-4" />} />
          <StatCard label="Module Admins" value={k.total_module_admins} sub="7 modules covered" accent="blue" icon={<UserCog className="h-4 w-4" />} />
          <StatCard label="Total Revenue" value={formatINR(k.total_revenue)} sub="Paid transactions" accent="green" icon={<IndianRupee className="h-4 w-4" />} />
          <StatCard label="Pending Approvals" value={k.pending_approvals} sub="Across all modules" accent="orange" icon={<CheckSquare className="h-4 w-4" />} />
          <StatCard label="Reports & Complaints" value={k.open_reports + k.open_tickets} sub={`${k.open_reports} reports • ${k.open_tickets} tickets`} accent="red" icon={<Flag className="h-4 w-4" />} />
          <StatCard label="Shopping Products" value={k.total_products} accent="blue" icon={<Package className="h-4 w-4" />} />
          <StatCard label="Classified Ads" value={k.total_classifieds} accent="orange" icon={<Tag className="h-4 w-4" />} />
          <StatCard label="B2B Businesses" value={k.total_b2b_businesses} accent="green" icon={<Building2 className="h-4 w-4" />} />
          <StatCard label="Job Postings" value={k.total_job_postings} accent="blue" icon={<Briefcase className="h-4 w-4" />} />
          <StatCard label="Matrimony Profiles" value={k.total_matrimony_profiles} accent="navy" icon={<HeartHandshake className="h-4 w-4" />} />
          <StatCard label="Service Providers" value={k.total_service_providers} accent="blue" icon={<Wrench className="h-4 w-4" />} />
          <StatCard label="Training Courses" value={k.total_courses} accent="green" icon={<GraduationCap className="h-4 w-4" />} />
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <BarChartCard
            title="Listings by Module"
            subtitle="Live database count of records across all 7 DealBay modules"
            items={data.modules.map((m) => ({ label: m.name, value: m.total_listings }))}
            color="#0879E8"
          />
          <BarChartCard
            title="Revenue by Module (INR)"
            subtitle="Paid transactions grouped by marketplace module"
            items={data.modules.map((m) => ({ label: m.name, value: m.revenue }))}
            color="#FF6500"
            formatValue={(v) => formatINR(v)}
          />
        </div>

        {/* 7 Module Cards */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-lg font-extrabold text-[#07165B]">Platform Modules (7)</h3>
            <Link href="/super-admin/modules" className="text-xs font-bold text-[#0879E8] hover:underline">
              Configure All Modules →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.modules.map((m) => (
              <div key={m.code} className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-[#0879E8]/50">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-base font-extrabold text-[#07165B]">{m.name}</h4>
                    <StatusPill status={m.is_active ? "active" : "paused"} />
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                    <div>
                      <p className="text-lg font-black text-[#07165B]">{m.total_listings}</p>
                      <p className="text-[10px] font-bold uppercase text-slate-500">Listings</p>
                    </div>
                    <div>
                      <p className="text-lg font-black text-[#FF6500]">{m.pending_approvals}</p>
                      <p className="text-[10px] font-bold uppercase text-slate-500">Pending</p>
                    </div>
                    <div>
                      <p className="text-lg font-black text-[#0879E8]">{m.total_users}</p>
                      <p className="text-[10px] font-bold uppercase text-slate-500">Accounts</p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-slate-600">
                    Assigned Admin:{" "}
                    <strong className="text-[#07165B]">
                      {m.assigned_admins.length ? m.assigned_admins.join(", ") : "Unassigned"}
                    </strong>
                  </p>
                </div>
                <Link
                  href={m.admin_route}
                  className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#07165B] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#0879E8]"
                >
                  Manage Module <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Admin Activity Logs */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#07165B]">
              <Activity className="h-4 w-4 text-[#FF6500]" /> Recent Admin Activity Logs
            </h3>
            <Link href="/super-admin/settings" className="text-xs font-bold text-[#0879E8] hover:underline">
              View All Logs →
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {data.recent_activity.map((log) => (
              <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs">
                <div>
                  <span className="font-bold text-[#07165B]">{log.actor_name}</span>{" "}
                  <span className="rounded-full bg-[#E7F6FF] px-2 py-0.5 text-[10px] font-bold text-[#0879E8]">
                    {log.module_code}
                  </span>
                  <p className="mt-0.5 text-slate-600">{log.description}</p>
                </div>
                <span className="text-[11px] font-medium text-slate-400">
                  {new Date(log.created_at).toLocaleString("en-IN")}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
