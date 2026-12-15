"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { formatINR } from "@/lib/utilities";

interface OverviewData {
  users: { total: number; active: number; verified: number; pending_role_requests: number; pending_documents: number };
  listings: {
    pending_approvals: number;
    total_products: number;
    pending_products: number;
    total_businesses: number;
    total_b2b_listings: number;
    total_jobs: number;
    total_matrimony_profiles: number;
    total_service_providers: number;
    total_services: number;
    total_courses: number;
    pending_courses: number;
  };
  transactions: {
    total_orders: number;
    total_bookings: number;
    total_applications: number;
    total_enrollments: number;
    total_payments: number;
    paid_revenue_inr: string;
  };
  moderation: { open_reports: number; open_tickets: number };
}

export default function ManagementOverviewPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["management-overview"],
    queryFn: () => api.get<OverviewData>("/management/overview/"),
  });

  if (isLoading || !data) {
    return <div className="dealbay-card p-8 text-sm text-slate-500">Loading management analytics...</div>;
  }

  const cards = [
    { label: "Pending Listing Approvals", value: data.listings.pending_approvals, href: "/management/approvals", highlight: true },
    { label: "Pending Role Requests", value: data.users.pending_role_requests, href: "/management/users" },
    { label: "Registered Users (Verified)", value: `${data.users.total} (${data.users.verified})`, href: "/management/users" },
    { label: "Total Products", value: data.listings.total_products, href: "/management/products" },
    { label: "B2B Businesses / Listings", value: `${data.listings.total_businesses} / ${data.listings.total_b2b_listings}`, href: "/management/businesses" },
    { label: "Jobs Posted", value: data.listings.total_jobs, href: "/management/jobs" },
    { label: "Matrimony Profiles", value: data.listings.total_matrimony_profiles, href: "/management/matrimony" },
    { label: "Services / Providers", value: `${data.listings.total_services} / ${data.listings.total_service_providers}`, href: "/management/services" },
    { label: "Courses", value: data.listings.total_courses, href: "/management/courses" },
    { label: "Orders / Bookings", value: `${data.transactions.total_orders} / ${data.transactions.total_bookings}`, href: "/management/payments" },
    { label: "Paid Revenue (INR)", value: formatINR(data.transactions.paid_revenue_inr), href: "/management/payments" },
    { label: "Open Reports / Tickets", value: `${data.moderation.open_reports} / ${data.moderation.open_tickets}`, href: "/management/reports" },
  ];

  return (
    <div className="space-y-6">
      <div className="dealbay-card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h1 className="text-2xl font-extrabold text-[#123B63]">Platform Administration Overview</h1>
          <p className="text-sm text-slate-600">Real-time moderation queue, user verification, and marketplace health.</p>
        </div>
        <Link href="/management/approvals" className="dealbay-btn-primary">
          Review Pending Queue ({data.listings.pending_approvals})
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <Link
            key={c.label}
            href={c.href}
            className={`dealbay-card-hover p-5 ${c.highlight ? "border-amber-300 bg-amber-50/40" : ""}`}
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{c.label}</p>
            <p className="mt-2 text-2xl font-extrabold text-[#123B63]">{c.value}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
