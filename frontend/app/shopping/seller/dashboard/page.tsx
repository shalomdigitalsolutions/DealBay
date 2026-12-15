"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock, IndianRupee, Package, ShoppingBag, XCircle } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatINR } from "@/lib/utilities";
import { StatusBadge } from "@/components/common/StatusBadge";
import { SellerWorkspaceShell } from "@/modules/shopping/components/SellerWorkspaceShell";

interface SellerDashboardRes {
  has_seller_profile: boolean;
  seller: { store_name: string; status: string; is_verified: boolean; city: string; state: string } | null;
  stats?: {
    total_products: number;
    published_products: number;
    pending_products: number;
    rejected_products: number;
    total_orders: number;
    pending_orders: number;
    completed_orders: number;
    total_revenue_inr: string;
  };
  recent_orders?: { id: number; order_number: string; total_amount: string; status: string; created_at: string }[];
}

export default function SellerDashboardPage() {
  const { user, loading } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ["seller-dashboard", user?.id],
    queryFn: () => api.get<SellerDashboardRes>("/shopping/seller/dashboard/"),
    enabled: Boolean(user),
  });

  if (!loading && !user) {
    return (
      <div className="mx-auto max-w-md px-4 py-14 text-center">
        <Link href="/login?next=/shopping/seller/dashboard" className="dealbay-btn-primary">
          Login to Seller Dashboard
        </Link>
      </div>
    );
  }

  if (isLoading || !data) {
    return <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-500">Loading seller dashboard...</div>;
  }

  if (!data.has_seller_profile || !data.seller) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 text-center">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-extrabold text-[#123B63]">Register as a Shopping Seller</h1>
          <p className="mt-2 text-sm text-slate-600">Complete your business application to unlock your seller dashboard.</p>
          <Link href="/shopping/seller" className="dealbay-btn-primary mt-5">
            Apply to Become a Seller
          </Link>
        </div>
      </div>
    );
  }

  const st = data.stats!;

  return (
    <SellerWorkspaceShell
      title={data.seller.store_name}
      subtitle={`${data.seller.city}, ${data.seller.state} • Seller Central Overview`}
    >
      {/* Store Banner Card */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#123B63] p-4 text-white sm:p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-extrabold sm:text-xl">{data.seller.store_name}</h2>
            <StatusBadge status={data.seller.status} />
          </div>
          <p className="mt-1 text-xs text-blue-100">
            {data.seller.city}, {data.seller.state} • Verified Storefront Console
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Link
            href="/shopping/seller/products"
            className="flex-1 rounded-xl bg-amber-400 px-4 py-2 text-center text-xs font-extrabold text-slate-950 hover:bg-amber-300 sm:flex-none"
          >
            + Add Product
          </Link>
          <Link
            href="/shopping/seller/orders"
            className="flex-1 rounded-xl bg-white/15 px-4 py-2 text-center text-xs font-bold text-white hover:bg-white/25 sm:flex-none"
          >
            Manage Orders
          </Link>
        </div>
      </div>

      {/* Metrics Grid (2 cols Mobile & Tablet, 4 cols Desktop) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[
          { label: "Total Products", val: st.total_products, icon: Package },
          { label: "Published Live", val: st.published_products, icon: CheckCircle2 },
          { label: "Pending Approval", val: st.pending_products, icon: Clock },
          { label: "Rejected", val: st.rejected_products, icon: XCircle },
          { label: "Total Orders", val: st.total_orders, icon: ShoppingBag },
          { label: "Pending Orders", val: st.pending_orders, icon: Clock },
          { label: "Completed Orders", val: st.completed_orders, icon: CheckCircle2 },
          { label: "Total Sales", val: formatINR(st.total_revenue_inr), icon: IndianRupee },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-5">
              <div className="flex items-center justify-between gap-2 text-[#1769AA]">
                <span className="truncate text-[10px] font-bold uppercase text-slate-500 sm:text-xs">{card.label}</span>
                <Icon className="h-4 w-4 shrink-0" />
              </div>
              <p className="mt-1.5 text-lg font-extrabold text-[#123B63] sm:mt-2 sm:text-2xl">{card.val}</p>
            </div>
          );
        })}
      </div>

      {/* Recent Orders: Table on Desktop/Tablet, Cards on Mobile */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-[#123B63] sm:text-lg">Recent Store Orders</h2>
          <Link href="/shopping/seller/orders" className="text-xs font-bold text-[#1769AA] hover:underline">
            View All Orders →
          </Link>
        </div>

        {data.recent_orders?.length ? (
          <>
            {/* Desktop/Tablet Table */}
            <div className="mt-4 hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs uppercase text-slate-500">
                    <th className="py-2.5 pr-4">Order #</th>
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 pr-4">Amount</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recent_orders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-3 pr-4 font-bold text-[#123B63]">{o.order_number}</td>
                      <td className="py-3 pr-4 text-xs text-slate-500">{new Date(o.created_at).toLocaleDateString()}</td>
                      <td className="py-3 pr-4 font-bold">{formatINR(o.total_amount)}</td>
                      <td className="py-3">
                        <StatusBadge status={o.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="mt-4 space-y-2.5 md:hidden">
              {data.recent_orders.map((o) => (
                <div key={o.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 p-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[#123B63]">{o.order_number}</p>
                    <p className="text-xs text-slate-500">{new Date(o.created_at).toLocaleDateString()}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="font-bold text-slate-900">{formatINR(o.total_amount)}</span>
                    <StatusBadge status={o.status} />
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="mt-3 text-sm text-slate-500">No orders received yet.</p>
        )}
      </div>
    </SellerWorkspaceShell>
  );
}
