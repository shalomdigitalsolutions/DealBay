"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  LayoutDashboard,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Store,
  X,
} from "lucide-react";

const SELLER_NAV = [
  { label: "Overview", href: "/shopping/seller/dashboard", icon: LayoutDashboard },
  { label: "Products & Inventory", href: "/shopping/seller/products", icon: Package },
  { label: "Orders & Fulfillment", href: "/shopping/seller/orders", icon: ClipboardList },
  { label: "Seller Profile", href: "/shopping/seller", icon: Store },
];

export function SellerWorkspaceShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const navContent = (onNavigate?: () => void) => (
    <nav className="space-y-1">
      {SELLER_NAV.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
              active ? "bg-[#1769AA] text-white shadow-sm" : "text-slate-700 hover:bg-[#EAF3FC] hover:text-[#1769AA]"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {(!sidebarCollapsed || onNavigate) && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-5 sm:px-6 sm:py-8 lg:px-8">
      {/* Top Bar on Mobile/Tablet with Drawer Trigger */}
      <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm lg:hidden">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#1769AA]">Seller Central</p>
          <h1 className="truncate text-base font-extrabold text-[#123B63] sm:text-lg">{title}</h1>
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#EAF3FC] px-3 py-2 text-xs font-bold text-[#1769AA]"
          aria-label="Open Seller menu"
        >
          <Menu className="h-4 w-4" /> Menu
        </button>
      </div>

      {/* Tablet / Mobile Horizontal Quick Nav */}
      <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto pb-1 lg:hidden">
        {SELLER_NAV.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition ${
                active
                  ? "bg-[#1769AA] text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>

      <div className="flex flex-col gap-6 lg:flex-row">
        {/* Desktop Collapsible Sidebar */}
        <aside className={`hidden shrink-0 lg:block ${sidebarCollapsed ? "w-16" : "w-64"} transition-all`}>
          <div className="sticky top-32 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
              {!sidebarCollapsed && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#1769AA]">DealBay Shopping</p>
                  <p className="text-sm font-extrabold text-[#123B63]">Seller Central</p>
                </div>
              )}
              <button
                type="button"
                onClick={() => setSidebarCollapsed((c) => !c)}
                aria-label={sidebarCollapsed ? "Expand seller sidebar" : "Collapse seller sidebar"}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#1769AA]"
              >
                {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
              </button>
            </div>
            {navContent()}
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="min-w-0 flex-1 space-y-6">
          <div className="hidden items-center justify-between gap-4 lg:flex">
            <div>
              <h1 className="text-2xl font-extrabold text-[#123B63]">{title}</h1>
              {subtitle && <p className="mt-0.5 text-xs text-slate-600">{subtitle}</p>}
            </div>
          </div>
          {children}
        </div>
      </div>

      {/* Mobile / Tablet Slide-out Seller Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#123B63] px-4 py-3.5 text-white">
              <span className="text-sm font-extrabold">Seller Central Menu</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close seller menu"
                className="rounded-lg p-1 text-blue-100 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">{navContent(() => setDrawerOpen(false))}</div>
          </div>
          <div className="flex-1 bg-slate-900/50" onClick={() => setDrawerOpen(false)} />
        </div>
      )}
    </div>
  );
}
