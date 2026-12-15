import React from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export default function MatrimonyMembershipPage() {
  return (
    <div className="dealbay-container py-10">
      <div className="dealbay-card mx-auto max-w-3xl space-y-4 p-8">
        <ShieldCheck className="h-9 w-9 text-[#1769AA]" />
        <h1 className="text-2xl font-extrabold text-[#123B63]">Matrimony Privacy Charter &amp; Controls</h1>
        <p className="text-sm leading-relaxed text-slate-600">
          DealBay Matrimony is built around family safety and strict consent. Every profile is moderated prior to
          publication, public guests never receive contact numbers or private family details, and photos respect your
          visibility preference (Public, Registered Members Only, or Accepted Matches Only).
        </p>
        <div className="flex gap-3 pt-2">
          <Link href="/dashboard/interests" className="dealbay-btn-primary">Create / Manage Profile</Link>
          <Link href="/matrimony" className="dealbay-btn-secondary">Browse Profiles</Link>
        </div>
      </div>
    </div>
  );
}
