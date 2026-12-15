"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Briefcase,
  Building2,
  CheckSquare,
  CreditCard,
  Flag,
  GraduationCap,
  HeartHandshake,
  LayoutDashboard,
  Package,
  Settings,
  ShieldCheck,
  Users,
  Wrench,
} from "lucide-react";
import { useAuth } from "@/lib/auth";

const ADMIN_LINKS = [
  { label: "Dashboard", href: "/management", icon: LayoutDashboard },
  { label: "Listing Approvals", href: "/management/approvals", icon: CheckSquare },
  { label: "Users & Roles", href: "/management/users", icon: Users },
  { label: "Products", href: "/management/products", icon: Package },
  { label: "B2B Businesses", href: "/management/businesses", icon: Building2 },
  { label: "Jobs", href: "/management/jobs", icon: Briefcase },
  { label: "Matrimony", href: "/management/matrimony", icon: HeartHandshake },
  { label: "Services", href: "/management/services", icon: Wrench },
  { label: "Courses", href: "/management/courses", icon: GraduationCap },
  { label: "Payments & Refunds", href: "/management/payments", icon: CreditCard },
  { label: "Reports & Audit Logs", href: "/management/reports", icon: Flag },
  { label: "Settings & Analytics", href: "/management/settings", icon: Settings },
];

export default function ManagementLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, isAdmin } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) {
      router.replace(user ? "/dashboard" : `/login?next=${encodeURIComponent(pathname || "/management")}`);
    }
  }, [loading, user, isAdmin, pathname, router]);

  if (loading || !user || !isAdmin) {
    return (
      <div className="dealbay-container py-16 text-center text-sm text-slate-500">
        Verifying administrator access...
      </div>
    );
  }

  return (
    <div className="dealbay-container py-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <div className="dealbay-card p-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3 text-[#123B63]">
              <ShieldCheck className="h-5 w-5 text-[#1769AA]" />
              <div>
                <p className="text-sm font-extrabold">Admin Console</p>
                <p className="text-[11px] text-slate-500">DealBay Central Moderation</p>
              </div>
            </div>
            <nav className="mt-3 space-y-1">
              {ADMIN_LINKS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition ${
                      active
                        ? "bg-[#123B63] text-white"
                        : "text-slate-700 hover:bg-[#EAF3FC] hover:text-[#1769AA]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="mt-4 border-t border-slate-100 pt-3">
              <Link href="/dashboard" className="flex items-center gap-2 text-xs font-semibold text-[#1769AA] hover:underline">
                <BarChart3 className="h-3.5 w-3.5" /> Switch to User Dashboard
              </Link>
            </div>
          </div>
        </aside>
        <section className="lg:col-span-9">{children}</section>
      </div>
    </div>
  );
}
