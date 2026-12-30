"use client";

import React from "react";
import { ModuleWorkspace } from "@/components/admin/ModuleWorkspace";

export default function JobsAdminPage() {
  return (
    <ModuleWorkspace
      moduleCode="jobs"
      title="Jobs & Recruitment Admin"
      description="Approve job postings, verify recruiters & companies, monitor applications & manage categories."
      statConfigs={[
        { key: "total_jobs", label: "Job Postings", accent: "navy" },
        { key: "pending_jobs", label: "Pending Jobs", accent: "orange" },
        { key: "total_companies", label: "Companies", accent: "blue" },
        { key: "total_applications", label: "Applications", accent: "green" },
        { key: "total_categories", label: "Categories", accent: "navy" },
        { key: "open_reports", label: "Reports", accent: "red" },
      ]}
      tabs={[
        {
          id: "jobs",
          label: "Job Postings",
          entity: "job",
          actions: [
            { label: "Approve", action: "approve", style: "approve" },
            { label: "Reject", action: "reject", style: "reject", needsReason: true },
            { label: "Delete", action: "delete", style: "danger" },
          ],
        },
        {
          id: "companies",
          label: "Companies & Recruiters",
          entity: "company",
          actions: [
            { label: "Verify", action: "verify", style: "approve" },
            { label: "Suspend", action: "suspend", style: "reject", needsReason: true },
          ],
        },
        {
          id: "applications",
          label: "Applications",
          entity: "application",
        },
        {
          id: "categories",
          label: "Job Categories",
          entity: "category",
          allowCreateCategory: true,
          createLabel: "New job category",
        },
        {
          id: "reports",
          label: "Reports",
          entity: "report",
        },
      ]}
    />
  );
}
