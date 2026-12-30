"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ReasonModal, StatCard, StatusPill, TableToolbar } from "@/components/admin/AdminPrimitives";
import { adminApi } from "@/lib/adminApi";
import { formatINR } from "@/lib/utilities";

export interface ModuleTabConfig {
  id: string;
  label: string;
  entity?: string;
  allowCreateCategory?: boolean;
  createLabel?: string;
  actions?: {
    label: string;
    action: string;
    style: "approve" | "reject" | "blue" | "danger";
    needsReason?: boolean;
  }[];
}

export interface ModuleStatConfig {
  key: string;
  label: string;
  accent?: "navy" | "blue" | "orange" | "green" | "red";
  isCurrency?: boolean;
}

interface ModuleRow {
  id: number;
  title?: string;
  subtitle?: string;
  price?: string | number;
  meta?: string;
  status?: string;
  reason?: string;
  reporter?: string;
  target_type?: string;
  details?: string;
  created_at?: string;
}

interface ModuleApiResponse {
  stats: Record<string, string | number>;
  rows: ModuleRow[];
}

export function ModuleWorkspace({
  moduleCode,
  title,
  description,
  statConfigs,
  tabs,
}: {
  moduleCode: string;
  title: string;
  description: string;
  statConfigs: ModuleStatConfig[];
  tabs: ModuleTabConfig[];
}) {
  const [activeTab, setActiveTab] = useState(tabs[0]?.id || "overview");
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [newName, setNewName] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [reasonState, setReasonState] = useState<{
    open: boolean;
    title: string;
    entity: string;
    action: string;
    id: number;
  }>({ open: false, title: "", entity: "", action: "", id: 0 });

  const currentTab = tabs.find((t) => t.id === activeTab) || tabs[0];

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-module", moduleCode, activeTab, search],
    queryFn: () =>
      adminApi.get<ModuleApiResponse>(
        `/admin-portal/modules/${moduleCode}/?tab=${encodeURIComponent(activeTab)}&search=${encodeURIComponent(search)}`
      ),
  });

  const showMsg = (type: "ok" | "err", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const runAction = async (entity: string, action: string, id: number, note = "") => {
    try {
      const res = await adminApi.post<{ detail: string }>(`/admin-portal/modules/${moduleCode}/`, {
        entity,
        action,
        id,
        note,
      });
      showMsg("ok", res.detail || "Action completed.");
      refetch();
    } catch (e: unknown) {
      showMsg("err", e instanceof Error ? e.message : "Action failed.");
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !currentTab.entity) return;
    try {
      const payload: Record<string, unknown> = {
        entity: currentTab.entity,
        action: "create",
        name: newName.trim(),
      };
      if (newPrice) payload.price_inr = Number(newPrice);
      const res = await adminApi.post<{ detail: string }>(`/admin-portal/modules/${moduleCode}/`, payload);
      showMsg("ok", res.detail || "Created.");
      setNewName("");
      setNewPrice("");
      refetch();
    } catch (e2: unknown) {
      showMsg("err", e2 instanceof Error ? e2.message : "Create failed.");
    }
  };

  const stats = data?.stats || {};
  const rows = data?.rows || [];

  return (
    <AdminShell requiredModule={moduleCode} pageTitle={title}>
      <div className="space-y-6">
        {/* Header Card */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E7F6FF] px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0879E8]">
              <ShieldCheck className="h-3.5 w-3.5" /> Module Admin Portal
            </div>
            <h2 className="mt-2 text-xl font-black text-[#07165B] sm:text-2xl">{title}</h2>
            <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">{description}</p>
          </div>
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-[#07165B] transition hover:border-[#0879E8] hover:bg-[#E7F6FF]"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh Live Data
          </button>
        </div>

        {/* Toast */}
        {toast && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-xs font-bold ${
              toast.type === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {toast.text}
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
          {statConfigs.map((sc) => {
            const raw = stats[sc.key] ?? 0;
            const display = sc.isCurrency ? formatINR(raw) : raw;
            return <StatCard key={sc.key} label={sc.label} value={display} accent={sc.accent || "blue"} />;
          })}
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTab(t.id);
                setSearch("");
              }}
              className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                activeTab === t.id
                  ? "bg-[#07165B] text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:border-[#0879E8] hover:text-[#0879E8]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Data Table Container */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-4">
            <TableToolbar
              search={search}
              onSearchChange={setSearch}
              placeholder={`Search ${currentTab.label.toLowerCase()}...`}
              rightSlot={
                currentTab.allowCreateCategory ? (
                  <form onSubmit={handleCreate} className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder={currentTab.createLabel || "New item name"}
                      className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs focus:border-[#0879E8] focus:outline-none"
                    />
                    {currentTab.entity === "plan" && (
                      <input
                        type="number"
                        value={newPrice}
                        onChange={(e) => setNewPrice(e.target.value)}
                        placeholder="Price ₹"
                        className="w-24 rounded-xl border border-slate-200 px-3 py-1.5 text-xs focus:border-[#0879E8] focus:outline-none"
                      />
                    )}
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 rounded-xl bg-[#FF6500] px-3 py-1.5 text-xs font-bold text-white hover:brightness-105"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add
                    </button>
                  </form>
                ) : undefined
              }
            />
          </div>

          {isLoading ? (
            <div className="space-y-2 p-6">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-xl bg-slate-100" />
              ))}
            </div>
          ) : error ? (
            <div className="p-8 text-center text-sm font-semibold text-red-600">
              {error instanceof Error ? error.message : "Failed to load module data."}
            </div>
          ) : rows.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No records found in <strong>{currentTab.label}</strong>.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Item / Record</th>
                    <th className="px-4 py-3">Details</th>
                    <th className="px-4 py-3">Value</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row) => (
                    <tr key={row.id} className="transition hover:bg-[#F7FBFF]">
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#07165B]">{row.title || row.reason || `#${row.id}`}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {row.subtitle || (row.reporter ? `Reported by ${row.reporter}` : "")}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {row.meta || row.details || "—"}
                      </td>
                      <td className="px-4 py-3 font-extrabold text-[#07165B]">
                        {row.price !== undefined && row.price !== ""
                          ? String(row.price).includes("–") || String(row.price).includes("LPA")
                            ? String(row.price)
                            : formatINR(row.price)
                          : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill status={row.status || "active"} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          {(currentTab.actions || []).map((act) => {
                            const cls =
                              act.style === "approve"
                                ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white border-emerald-200"
                                : act.style === "reject"
                                ? "bg-amber-50 text-amber-800 hover:bg-amber-500 hover:text-white border-amber-200"
                                : act.style === "danger"
                                ? "bg-red-50 text-red-700 hover:bg-red-600 hover:text-white border-red-200"
                                : "bg-[#E7F6FF] text-[#0879E8] hover:bg-[#0879E8] hover:text-white border-[#BAE0FF]";
                            const Icon =
                              act.style === "approve"
                                ? CheckCircle2
                                : act.style === "reject"
                                ? XCircle
                                : act.style === "danger"
                                ? Trash2
                                : null;
                            return (
                              <button
                                key={act.action}
                                type="button"
                                onClick={() => {
                                  if (act.needsReason) {
                                    setReasonState({
                                      open: true,
                                      title: `${act.label}: ${row.title || `#${row.id}`}`,
                                      entity: currentTab.entity || "item",
                                      action: act.action,
                                      id: row.id,
                                    });
                                  } else {
                                    runAction(currentTab.entity || "item", act.action, row.id);
                                  }
                                }}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${cls}`}
                              >
                                {Icon && <Icon className="h-3 w-3" />}
                                {act.label}
                              </button>
                            );
                          })}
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

      <ReasonModal
        open={reasonState.open}
        title={reasonState.title}
        confirmLabel="Submit"
        onClose={() => setReasonState((s) => ({ ...s, open: false }))}
        onConfirm={(note) => runAction(reasonState.entity, reasonState.action, reasonState.id, note)}
      />
    </AdminShell>
  );
}
