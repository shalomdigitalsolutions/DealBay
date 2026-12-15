import React from "react";

export default function TermsPage() {
  return (
    <div className="dealbay-container py-10">
      <div className="dealbay-card space-y-4 p-8 text-sm text-slate-700">
        <h1 className="text-3xl font-extrabold text-[#123B63]">DealBay Terms of Service</h1>
        <p>
          By registering on DealBay, you agree to provide accurate business, product, employment, service, or profile
          information. All user-generated listings are subject to admin moderation and approval before publication.
        </p>
        <h2 className="text-lg font-bold text-[#123B63]">1. Marketplace Conduct</h2>
        <p>
          Prohibited, counterfeit, misleading, or fraudulent listings are rejected or suspended and logged in platform
          audit trails.
        </p>
        <h2 className="text-lg font-bold text-[#123B63]">2. Transactions &amp; Refunds</h2>
        <p>
          Shopping orders and course enrollments use backend-verified Razorpay transactions. Eligible cancellations and
          refunds are tracked in the user dashboard.
        </p>
      </div>
    </div>
  );
}
