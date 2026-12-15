import Link from "next/link";
import React from "react";

export default function ServiceBookingsShortcutPage() {
  return (
    <div className="dealbay-container py-12 text-center">
      <div className="dealbay-card mx-auto max-w-lg p-8">
        <h1 className="text-2xl font-bold text-[#123B63]">Manage Service Bookings</h1>
        <p className="mt-2 text-sm text-slate-600">
          View your upcoming appointments, provider acceptances, or manage incoming customer requests in your Dashboard.
        </p>
        <Link href="/dashboard/bookings" className="dealbay-btn-primary mt-5">
          Go to Dashboard Bookings
        </Link>
      </div>
    </div>
  );
}
