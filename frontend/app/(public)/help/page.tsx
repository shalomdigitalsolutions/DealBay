import React from "react";
import Link from "next/link";

export default function HelpPage() {
  return (
    <div className="dealbay-container py-10">
      <div className="dealbay-card space-y-6 p-8">
        <h1 className="text-3xl font-extrabold text-[#123B63]">Help Center &amp; Marketplace Guidelines</h1>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <h2 className="text-lg font-bold text-[#123B63]">How Listing Approval Works</h2>
            <p className="mt-1 text-sm text-slate-600">
              To keep DealBay trustworthy, all sellers, B2B suppliers, employers, service providers, instructors, and
              individual public listings are reviewed by our moderation team before becoming publicly visible. Track
              approval status anytime in your User Dashboard.
            </p>
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#123B63]">One Account, Multiple Roles</h2>
            <p className="mt-1 text-sm text-slate-600">
              You do not need separate accounts for Shopping, B2B, Jobs, Matrimony, Services, or Courses. Request
              additional roles from Dashboard → Profile &amp; Roles.
            </p>
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#123B63]">Matrimony Privacy Controls</h2>
            <p className="mt-1 text-sm text-slate-600">
              Contact phone numbers are hidden from public visitors and only shared with mutual accepted matches when
              permitted. You can restrict photo visibility to Members Only or Accepted Matches Only.
            </p>
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#123B63]">Need Direct Help?</h2>
            <p className="mt-1 text-sm text-slate-600">
              Raise a tracked support ticket anytime from our Contact Support page.
            </p>
            <Link href="/contact" className="dealbay-btn-secondary mt-3">
              Open Support Ticket
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
