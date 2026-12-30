"use client";

import React from "react";
import { ModuleWorkspace } from "@/components/admin/ModuleWorkspace";

export default function MatrimonyAdminPage() {
  return (
    <ModuleWorkspace
      moduleCode="matrimony"
      title="Matrimony & Matchmaking Admin"
      description="Privacy-protected moderation: verify & approve profiles, manage plans & monitor reported accounts."
      statConfigs={[
        { key: "total_profiles", label: "Profiles", accent: "navy" },
        { key: "verified_profiles", label: "Verified", accent: "green" },
        { key: "pending_profiles", label: "Pending Review", accent: "orange" },
        { key: "active_plans", label: "Membership Plans", accent: "blue" },
        { key: "open_reports", label: "Reported Profiles", accent: "red" },
      ]}
      tabs={[
        {
          id: "profiles",
          label: "Member Profiles (Privacy-Masked)",
          entity: "profile",
          actions: [
            { label: "Verify", action: "verify", style: "approve" },
            { label: "Approve", action: "approve", style: "blue" },
            { label: "Reject", action: "reject", style: "reject", needsReason: true },
          ],
        },
        {
          id: "plans",
          label: "Membership Plans",
          entity: "plan",
          allowCreateCategory: true,
          createLabel: "New plan name",
        },
        {
          id: "reports",
          label: "Reports & Fraud Watch",
          entity: "report",
        },
      ]}
    />
  );
}
