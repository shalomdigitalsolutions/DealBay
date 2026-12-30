"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  ExternalLink,
  GraduationCap,
  HeartHandshake,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Tag,
  UserCog,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { adminApi } from "@/lib/adminApi";
import { useAdminAuth } from "@/lib/adminAuth";

const SUPER_ADMIN_NAV = [
  { label: "Dashboard", href: "/super-admin/dashboard", icon: LayoutDashboard },
  { label: "Modules", href: "/super-admin/modules", icon: Layers },
  { label: "Admin Accounts", href: "/super-admin/admins", icon: UserCog },
  { label: "All Users", href: "/super-admin/users", icon: Users },
  { label: "Analytics & Exports", href: "/super-admin/analytics", icon: BarChart3 },
  { label: "Settings & Moderation", href: "/super-admin/settings", icon: Settings },
];

const MODULE_NAV = [
  { code: "shopping", label: "Shopping Admin", href: "/admin/shopping", icon: ShoppingBag },
  { code: "classifieds", label: "Classifieds Admin", href: "/admin/classifieds", icon: Tag },
  { code: "b2b", label: "B2B Admin", href: "/admin/b2b", icon: Building2 },
  { code: "jobs", label: "Jobs Admin", href: "/admin/jobs", icon: Briefcase },
  { code: "matrimony", label: "Matrimony Admin", href: "/admin/matrimony", icon: HeartHandshake },
  { code: "services", label: "Services Admin", href: "/admin/services", icon: Wrench },
  { code: "training", label: "Training Admin", href: "/admin/training", icon: GraduationCap },
];

interface AdminNotif {
  id: number;
  title: string;
  message: string;
  category: string;
  link: string;
  is_read: boolean;
  created_at: string;
}

export function AdminShell({
  children,
  requireSuperAdmin = false,
  requiredModule,
  pageTitle,
}: {
  children: React.ReactNode;
  requireSuperAdmin?: boolean;
  requiredModule?: string;
  pageTitle?: string;
}) {
  const { admin, loading, logout, canAccessModule } = useAdminAuth();
  const pathname = usePathname() || "";
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    if (!loading && !admin) {
      router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [loading, admin, pathname, router]);

  const { data: notifData, refetch: refetchNotifs } = useQuery({
    queryKey: ["admin-notifs", admin?.id],
    queryFn: () => adminApi.get<{ results: AdminNotif[]; unread_count: number }>("/admin-portal/notifications/"),
    enabled: Boolean(admin),
    staleTime: 20_000,
  });

  if (loading || !admin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F3F5F9]">
        <div className="rounded-2xl border border-slate-200 bg-white px-8 py-6 text-center shadow-sm">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-[#0879E8] border-t-transparent" />
          <p className="mt-3 text-sm font-bold text-[#07165B]">Verifying administrator session...</p>
        </div>
      </div>
    );
  }

  const forbidden =
    (requireSuperAdmin && !admin.is_super_admin) ||
    (requiredModule && !canAccessModule(requiredModule));

  const visibleModuleLinks = admin.is_super_admin
    ? MODULE_NAV
    : MODULE_NAV.filter((m) => admin.assigned_modules.includes(m.code));

  const handleLogout = async () => {
    await logout();
    router.push("/admin/login");
  };

  const SidebarContent = () => (
    <div className="flex h-full flex-col bg-[#07165B] text-white">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <Link href={admin.default_route} className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF7A00] to-[#FF5500] shadow-md">
            <ShieldCheck className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="text-sm font-black tracking-tight text-white">
              DealBay <span className="text-[#FFD900]">Admin</span>
            </p>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-200">
              {admin.is_super_admin ? "Super Admin Portal" : "Module Portal"}
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1 text-blue-200 hover:bg-white/10 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {admin.is_super_admin && (
          <div>
            <p className="mb-2 px-3 text-[10px] font-extrabold uppercase tracking-wider text-blue-300/80">
              Super Admin
            </p>
            <div className="space-y-1">
              {SUPER_ADMIN_NAV.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                      active
                        ? "bg-[#FF6500] text-white shadow-sm"
                        : "text-blue-100 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <p className="mb-2 px-3 text-[10px] font-extrabold uppercase tracking-wider text-blue-300/80">
            {admin.is_super_admin ? "Module Portals (7)" : "Assigned Module"}
          </p>
          <div className="space-y-1">
            {visibleModuleLinks.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                    active
                      ? "bg-[#0879E8] text-white shadow-sm"
                      : "text-blue-100 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="mb-3 rounded-xl bg-white/10 px-3 py-2.5">
          <p className="truncate text-xs font-extrabold text-white">{admin.full_name}</p>
          <p className="truncate text-[11px] text-blue-200">{admin.role_label}</p>
          <p className="mt-0.5 text-[10px] font-bold text-[#FFD900]">{admin.admin_code}</p>
        </div>
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/"
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-2 text-[11px] font-bold text-white transition hover:bg-white/20"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Live Site
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-red-500/20 px-2.5 py-2 text-[11px] font-bold text-red-100 transition hover:bg-red-500/40"
          >
            <LogOut className="h-3.5 w-3.5" /> Logout
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F3F5F9] text-[#07165B]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 max-w-[82vw] shadow-2xl">
            <SidebarContent />
          </div>
          <div className="flex-1 bg-[#07165B]/50 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 shadow-sm sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Toggle sidebar"
              className="rounded-xl p-2 text-[#07165B] hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-black text-[#07165B] sm:text-lg">
                {pageTitle || (admin.is_super_admin ? "Super Admin Console" : admin.role_label)}
              </h1>
              <p className="hidden text-[11px] font-medium text-slate-500 sm:block">
                DealBay India • Role-Based Administration System
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <span className="hidden rounded-full border border-[#0879E8]/25 bg-[#E7F6FF] px-3 py-1 text-[11px] font-extrabold text-[#0879E8] sm:inline-flex">
              {admin.role_label}
            </span>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Admin notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-[#07165B] transition hover:border-[#0879E8] hover:text-[#0879E8]"
              >
                <Bell className="h-4 w-4" />
                {(notifData?.unread_count || 0) > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#FF6500] px-1 text-[9px] font-extrabold text-white">
                    {notifData?.unread_count}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 top-11 z-50 w-80 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xl">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="text-xs font-extrabold text-[#07165B]">
                        Notifications ({notifData?.unread_count || 0} unread)
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminApi.post("/admin-portal/notifications/", { action: "mark_all_read" });
                          refetchNotifs();
                        }}
                        className="text-[11px] font-bold text-[#0879E8] hover:underline"
                      >
                        Mark all read
                      </button>
                    </div>
                    <div className="mt-2 max-h-72 space-y-1.5 overflow-y-auto">
                      {notifData?.results?.length ? (
                        notifData.results.slice(0, 8).map((n) => (
                          <Link
                            key={n.id}
                            href={n.link || admin.default_route}
                            onClick={() => setNotifOpen(false)}
                            className={`block rounded-xl p-2.5 text-xs transition hover:bg-[#EFF8FF] ${
                              n.is_read ? "bg-slate-50" : "border border-[#BAE0FF] bg-[#EFF8FF]/70"
                            }`}
                          >
                            <p className="font-bold text-[#07165B]">{n.title}</p>
                            <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">{n.message}</p>
                          </Link>
                        ))
                      ) : (
                        <p className="py-4 text-center text-xs text-slate-500">No notifications yet.</p>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="hidden items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-red-300 hover:bg-red-50 hover:text-red-600 sm:inline-flex"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          </div>
        </header>

        {/* Body */}
        <main className="flex-1 p-4 sm:p-6">
          {forbidden ? (
            <div className="mx-auto mt-12 max-w-lg rounded-3xl border border-red-200 bg-white p-8 text-center shadow-sm">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-red-600">
                <Lock className="h-7 w-7" />
              </div>
              <h2 className="mt-4 text-xl font-black text-[#07165B]">Access Restricted (403)</h2>
              <p className="mt-2 text-sm text-slate-600">
                Your role (<strong>{admin.role_label}</strong>) does not have permission to access this portal. Module
                admins can only manage their assigned module.
              </p>
              <Link
                href={admin.default_route}
                className="mt-6 inline-flex items-center justify-center rounded-full bg-[#0879E8] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#07165B]"
              >
                Return to My Portal
              </Link>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
