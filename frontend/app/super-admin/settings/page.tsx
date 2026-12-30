"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bell, CheckCircle2, Flag, Image as ImageIcon, Layers, Settings, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { PaginationBar, StatusPill } from "@/components/admin/AdminPrimitives";
import { adminApi } from "@/lib/adminApi";
import { formatINR } from "@/lib/utilities";

export default function SuperAdminSettingsPage() {
  const [tab, setTab] = useState<"settings" | "banners" | "plans" | "reports" | "logs" | "notifications">("logs");
  const [msg, setMsg] = useState("");
  const [logPage, setLogPage] = useState(1);

  const [bannerTitle, setBannerTitle] = useState("");
  const [bannerUrl, setBannerUrl] = useState("/classifieds");
  const [planName, setPlanName] = useState("");
  const [planPrice, setPlanPrice] = useState("999");
  const [notifTitle, setNotifTitle] = useState("");
  const [notifBody, setNotifBody] = useState("");

  const { data: settingsData, refetch: refetchSettings } = useQuery({
    queryKey: ["sa-settings"],
    queryFn: () => adminApi.get<{ results: { key: string; category: string; description: string; value: Record<string, unknown> }[] }>("/admin-portal/super-admin/settings/"),
    enabled: tab === "settings",
  });
  const { data: bannersData, refetch: refetchBanners } = useQuery({
    queryKey: ["sa-banners"],
    queryFn: () => adminApi.get<{ results: { id: number; title: string; target_url: string; placement: string; status: string }[] }>("/admin-portal/super-admin/banners/"),
    enabled: tab === "banners",
  });
  const { data: plansData, refetch: refetchPlans } = useQuery({
    queryKey: ["sa-plans"],
    queryFn: () => adminApi.get<{ results: { id: number; name: string; module: string; billing_cycle: string; price_inr: string; is_active: boolean }[] }>("/admin-portal/super-admin/plans/"),
    enabled: tab === "plans",
  });
  const { data: reportsData, refetch: refetchReports } = useQuery({
    queryKey: ["sa-reports"],
    queryFn: () => adminApi.get<{ reports: { id: number; module: string; reporter: string; reason: string; status: string }[]; complaints: { id: number; module: string; reporter: string; subject: string; status: string }[] }>("/admin-portal/super-admin/reports/"),
    enabled: tab === "reports",
  });
  const { data: logsData } = useQuery({
    queryKey: ["sa-logs", logPage],
    queryFn: () => adminApi.get<{ results: { id: number; actor_name: string; module_code: string; action: string; description: string; ip_address: string; created_at: string }[]; meta: { page: number; total: number; total_pages: number } }>(`/admin-portal/super-admin/activity-logs/?page=${logPage}`),
    enabled: tab === "logs",
  });

  const tabs = [
    { id: "logs", label: "Activity Logs", icon: Settings },
    { id: "reports", label: "Reports & Complaints", icon: Flag },
    { id: "banners", label: "Banners & Ads", icon: ImageIcon },
    { id: "plans", label: "Subscription Plans", icon: Layers },
    { id: "notifications", label: "Broadcast Alerts", icon: Bell },
    { id: "settings", label: "Platform Settings", icon: Settings },
  ] as const;

  return (
    <AdminShell requireSuperAdmin pageTitle="Global Settings, Moderation & Logs">
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => { setTab(t.id); setMsg(""); }}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
                  tab === t.id ? "bg-[#07165B] text-white" : "border border-slate-200 bg-white text-slate-700 hover:border-[#0879E8]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {t.label}
              </button>
            );
          })}
        </div>

        {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-700">{msg}</div>}

        {tab === "logs" && (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-extrabold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Admin</th>
                    <th className="px-4 py-3">Module</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(logsData?.results || []).map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-3 font-bold text-[#07165B]">{l.actor_name}</td>
                      <td className="px-4 py-3"><span className="rounded-full bg-[#E7F6FF] px-2 py-0.5 text-[10px] font-bold text-[#0879E8]">{l.module_code}</span></td>
                      <td className="px-4 py-3 font-semibold text-slate-700">{l.action.replace(/_/g, " ")}</td>
                      <td className="px-4 py-3 text-slate-600">{l.description}</td>
                      <td className="px-4 py-3 text-[11px] text-slate-400">{new Date(l.created_at).toLocaleString("en-IN")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {logsData?.meta && <PaginationBar page={logsData.meta.page} totalPages={logsData.meta.total_pages} total={logsData.meta.total} onPageChange={setLogPage} />}
          </div>
        )}

        {tab === "reports" && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-sm font-extrabold text-[#07165B]">Reported Content</h3>
              <div className="mt-3 space-y-2.5">
                {(reportsData?.reports || []).map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                    <div>
                      <p className="font-bold text-[#07165B]">{r.reason} <span className="text-[#0879E8]">({r.module})</span></p>
                      <p className="text-slate-500">By {r.reporter}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusPill status={r.status} />
                      {r.status === "open" && (
                        <button type="button" onClick={async () => { await adminApi.post("/admin-portal/super-admin/reports/", { kind: "report", id: r.id }); setMsg("Report resolved."); refetchReports(); }} className="rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white">Resolve</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-sm font-extrabold text-[#07165B]">Customer Complaints / Tickets</h3>
              <div className="mt-3 space-y-2.5">
                {(reportsData?.complaints || []).map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                    <div>
                      <p className="font-bold text-[#07165B]">{c.subject}</p>
                      <p className="text-slate-500">{c.module} • By {c.reporter}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusPill status={c.status} />
                      {c.status === "open" && (
                        <button type="button" onClick={async () => { await adminApi.post("/admin-portal/super-admin/reports/", { kind: "complaint", id: c.id }); setMsg("Complaint resolved."); refetchReports(); }} className="rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white">Resolve</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === "banners" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <form onSubmit={async (e) => { e.preventDefault(); await adminApi.post("/admin-portal/super-admin/banners/", { title: bannerTitle, target_url: bannerUrl }); setBannerTitle(""); setMsg("Banner created."); refetchBanners(); }} className="flex flex-wrap gap-2">
              <input required value={bannerTitle} onChange={(e) => setBannerTitle(e.target.value)} placeholder="Banner title..." className="dealbay-input flex-1" />
              <input value={bannerUrl} onChange={(e) => setBannerUrl(e.target.value)} placeholder="Target URL" className="dealbay-input w-48" />
              <button type="submit" className="rounded-xl bg-[#FF6500] px-4 py-2 text-xs font-extrabold text-white">Add Banner</button>
            </form>
            <div className="mt-4 space-y-2">
              {(bannersData?.results || []).map((b) => (
                <div key={b.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-xs">
                  <div>
                    <p className="font-bold text-[#07165B]">{b.title}</p>
                    <p className="text-slate-500">{b.placement} • {b.target_url}</p>
                  </div>
                  <button type="button" onClick={async () => { await adminApi.delete(`/admin-portal/super-admin/banners/?id=${b.id}`); setMsg("Banner deleted."); refetchBanners(); }} className="rounded-lg bg-red-50 p-1.5 text-red-600"><Trash2 className="h-4 w-4" /></button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "plans" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <form onSubmit={async (e) => { e.preventDefault(); await adminApi.post("/admin-portal/super-admin/plans/", { name: planName, price_inr: Number(planPrice), module: "global" }); setPlanName(""); setMsg("Plan created."); refetchPlans(); }} className="flex flex-wrap gap-2">
              <input required value={planName} onChange={(e) => setPlanName(e.target.value)} placeholder="Plan name..." className="dealbay-input flex-1" />
              <input type="number" value={planPrice} onChange={(e) => setPlanPrice(e.target.value)} placeholder="Price ₹" className="dealbay-input w-32" />
              <button type="submit" className="rounded-xl bg-[#0879E8] px-4 py-2 text-xs font-extrabold text-white">Create Plan</button>
            </form>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(plansData?.results || []).map((p) => (
                <div key={p.id} className="rounded-xl border border-slate-200 p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-[#07165B]">{p.name}</span>
                    <StatusPill status={p.is_active ? "active" : "paused"} />
                  </div>
                  <p className="mt-1 text-lg font-black text-[#0879E8]">{formatINR(p.price_inr)} <span className="text-[11px] font-normal text-slate-500">/ {p.billing_cycle}</span></p>
                  <p className="mt-1 text-slate-500">Module: {p.module}</p>
                  <button type="button" onClick={async () => { await adminApi.patch("/admin-portal/super-admin/plans/", { id: p.id, is_active: !p.is_active }); refetchPlans(); }} className="mt-3 rounded-lg bg-slate-100 px-3 py-1 font-bold text-[#07165B]">
                    {p.is_active ? "Deactivate" : "Activate"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "notifications" && (
          <form onSubmit={async (e) => { e.preventDefault(); await adminApi.post("/admin-portal/notifications/", { action: "broadcast", title: notifTitle, message: notifBody }); setNotifTitle(""); setNotifBody(""); setMsg("Broadcast notification sent to all active admins."); }} className="max-w-xl space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-base font-extrabold text-[#07165B]">Broadcast Notification to Admins</h3>
            <input required value={notifTitle} onChange={(e) => setNotifTitle(e.target.value)} placeholder="Notification Title" className="dealbay-input" />
            <textarea required rows={3} value={notifBody} onChange={(e) => setNotifBody(e.target.value)} placeholder="Announcement message..." className="dealbay-input" />
            <button type="submit" className="rounded-full bg-[#FF6500] px-6 py-2.5 text-xs font-extrabold text-white">Send Broadcast</button>
          </form>
        )}

        {tab === "settings" && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {(settingsData?.results || []).map((s) => (
              <div key={s.key} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-extrabold text-[#07165B]">{s.key.replace(/_/g, " ").toUpperCase()}</h4>
                  <span className="rounded-full bg-[#E7F6FF] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#0879E8]">{s.category}</span>
                </div>
                <p className="mt-1 text-xs text-slate-500">{s.description}</p>
                <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-50 p-3 text-[11px] font-semibold text-[#07165B]">
                  {JSON.stringify(s.value, null, 2)}
                </pre>
                <button type="button" onClick={async () => { await adminApi.patch("/admin-portal/super-admin/settings/", { settings: [{ key: s.key, category: s.category, value: s.value, description: s.description }] }); setMsg(`Saved ${s.key}.`); refetchSettings(); }} className="mt-3 inline-flex items-center gap-1 rounded-lg bg-[#0879E8] px-3 py-1.5 text-xs font-bold text-white">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Save Setting
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
