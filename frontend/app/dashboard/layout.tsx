"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Briefcase,
  Building2,
  GraduationCap,
  HeartHandshake,
  LayoutDashboard,
  MessageSquare,
  Package,
  PlusSquare,
  Settings,
  ShieldCheck,
  UserCircle,
  Wrench,
} from "lucide-react";
import { useAuth } from "@/lib/auth";

const DASHBOARD_LINKS = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Profile & Roles", href: "/dashboard/profile", icon: UserCircle },
  { label: "My Orders", href: "/dashboard/orders", icon: Package },
  { label: "My Listings & Post Ad", href: "/dashboard/listings", icon: PlusSquare },
  { label: "Job Applications", href: "/dashboard/applications", icon: Briefcase },
  { label: "B2B Enquiries & RFQs", href: "/dashboard/enquiries", icon: Building2 },
  { label: "Matrimony & Matches", href: "/dashboard/interests", icon: HeartHandshake },
  { label: "Service Bookings", href: "/dashboard/bookings", icon: Wrench },
  { label: "Courses & Learning", href: "/dashboard/courses", icon: GraduationCap },
  { label: "Messages", href: "/dashboard/messages", icon: MessageSquare },
  { label: "Notifications", href: "/dashboard/notifications", icon: Bell },
  { label: "Settings & Security", href: "/dashboard/settings", icon: Settings },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, isAdmin } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname || "/dashboard")}`);
    }
  }, [loading, user, pathname, router]);

  if (loading || !user) {
    return <div className="dealbay-container py-16 text-center text-sm text-slate-500">Loading your workspace...</div>;
  }

  return (
    <div className="dealbay-container py-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <div className="dealbay-card p-4">
            <div className="border-b border-slate-100 pb-3">
              <p className="font-bold text-[#123B63]">{user.full_name}</p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {user.approved_roles.map((r) => (
                  <span key={r} className="rounded-md bg-[#EAF3FC] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#1769AA]">
                    {r.replace("_", " ")}
                  </span>
                ))}
              </div>
            </div>

            <nav className="mt-3 space-y-1">
              {DASHBOARD_LINKS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition ${
                      active
                        ? "bg-[#1769AA] text-white"
                        : "text-slate-700 hover:bg-[#EAF3FC] hover:text-[#1769AA]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              {isAdmin && (
                <Link
                  href="/management"
                  className="mt-2 flex items-center gap-2.5 rounded-xl border border-blue-200 bg-[#EAF3FC] px-3 py-2 text-sm font-bold text-[#123B63] hover:bg-blue-100"
                >
                  <ShieldCheck className="h-4 w-4 text-[#1769AA]" /> Admin Console
                </Link>
              )}
            </nav>
          </div>
        </aside>

        <section className="lg:col-span-9">{children}</section>
      </div>
    </div>
  );
}
