"use client";

import React, { useState } from "react";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";

export function StatCard({
  label,
  value,
  sub,
  accent = "blue",
  icon,
}: {
  label: string;
  value: string | number;
  sub?: string;
  accent?: "navy" | "blue" | "orange" | "green" | "red";
  icon?: React.ReactNode;
}) {
  const accentMap = {
    navy: "bg-[#07165B]/10 text-[#07165B]",
    blue: "bg-[#E7F6FF] text-[#0879E8]",
    orange: "bg-[#FFF3EB] text-[#FF6500]",
    green: "bg-emerald-50 text-emerald-700",
    red: "bg-red-50 text-red-600",
  };
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_2px_10px_rgba(7,22,91,0.04)] transition hover:border-[#0879E8]/40 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
        {icon && (
          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${accentMap[accent]}`}>
            {icon}
          </div>
        )}
      </div>
      <p className="mt-2 text-2xl font-black tracking-tight text-[#07165B]">{value}</p>
      {sub && <p className="mt-1 text-xs font-medium text-slate-500">{sub}</p>}
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  const s = (status || "").toLowerCase();
  let cls = "bg-slate-100 text-slate-700 border-slate-200";
  if (["active", "published", "approved", "verified", "paid", "delivered", "completed", "confirmed", "resolved", "action_taken"].includes(s)) {
    cls = "bg-emerald-50 text-emerald-700 border-emerald-200";
  } else if (["pending", "pending_review", "under_review", "open", "shipped", "requested"].includes(s)) {
    cls = "bg-amber-50 text-amber-800 border-amber-200";
  } else if (["rejected", "suspended", "cancelled", "failed", "deleted", "revoked"].includes(s)) {
    cls = "bg-red-50 text-red-700 border-red-200";
  } else if (["sold", "paused", "refunded"].includes(s)) {
    cls = "bg-blue-50 text-[#0879E8] border-blue-200";
  }
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10.5px] font-extrabold capitalize ${cls}`}>
      {status.replace(/_/g, " ")}
    </span>
  );
}

export function BarChartCard({
  title,
  subtitle,
  items,
  color = "#0879E8",
  formatValue,
}: {
  title: string;
  subtitle?: string;
  items: { label: string; value: number }[];
  color?: string;
  formatValue?: (v: number) => string;
}) {
  const maxVal = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_10px_rgba(7,22,91,0.04)]">
      <h3 className="text-sm font-extrabold text-[#07165B]">{title}</h3>
      {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      <div className="mt-5 space-y-3">
        {items.map((it) => {
          const pct = Math.max(3, Math.round((it.value / maxVal) * 100));
          return (
            <div key={it.label}>
              <div className="mb-1 flex items-center justify-between text-xs font-semibold">
                <span className="truncate text-slate-700">{it.label}</span>
                <span className="ml-2 shrink-0 font-extrabold text-[#07165B]">
                  {formatValue ? formatValue(it.value) : it.value}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${pct}%`, backgroundColor: color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function TableToolbar({
  search,
  onSearchChange,
  placeholder = "Search records...",
  rightSlot,
}: {
  search: string;
  onSearchChange: (val: string) => void;
  placeholder?: string;
  rightSlot?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div className="relative w-full sm:max-w-xs">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs font-medium text-[#07165B] placeholder:text-slate-400 focus:border-[#0879E8] focus:outline-none focus:ring-2 focus:ring-[#0879E8]/20"
        />
      </div>
      {rightSlot && <div className="flex flex-wrap items-center gap-2">{rightSlot}</div>}
    </div>
  );
}

export function PaginationBar({
  page,
  totalPages,
  total,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (p: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
      <span>
        Total <strong className="text-[#07165B]">{total}</strong> records • Page{" "}
        <strong className="text-[#07165B]">{page}</strong> of {totalPages}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-bold text-[#07165B] disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" /> Prev
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-bold text-[#07165B] disabled:opacity-40"
        >
          Next <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function ReasonModal({
  open,
  title,
  placeholder = "Enter reason or note...",
  confirmLabel = "Confirm",
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  placeholder?: string;
  confirmLabel?: string;
  onClose: () => void;
  onConfirm: (note: string) => void;
}) {
  const [note, setNote] = useState("");
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#07165B]/50 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
        >
          <X className="h-4 w-4" />
        </button>
        <h3 className="text-base font-extrabold text-[#07165B]">{title}</h3>
        <textarea
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={placeholder}
          className="mt-3 w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-[#0879E8] focus:outline-none focus:ring-2 focus:ring-[#0879E8]/20"
        />
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm(note.trim());
              setNote("");
              onClose();
            }}
            className="rounded-full bg-[#FF6500] px-5 py-2 text-xs font-bold text-white hover:brightness-105"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
