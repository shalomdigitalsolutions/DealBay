"use client";

import React from "react";
import { ModuleWorkspace } from "@/components/admin/ModuleWorkspace";

export default function ServicesAdminPage() {
  return (
    <ModuleWorkspace
      moduleCode="services"
      title="Local Services Admin"
      description="Verify service providers, approve service listings, manage categories, bookings & ratings."
      statConfigs={[
        { key: "total_providers", label: "Providers", accent: "navy" },
        { key: "verified_providers", label: "Verified", accent: "green" },
        { key: "total_services", label: "Services", accent: "blue" },
        { key: "pending_services", label: "Pending", accent: "orange" },
        { key: "total_bookings", label: "Bookings", accent: "blue" },
        { key: "avg_rating", label: "Avg Rating", accent: "green" },
        { key: "open_reports", label: "Complaints", accent: "red" },
      ]}
      tabs={[
        {
          id: "providers",
          label: "Service Providers",
          entity: "provider",
          actions: [
            { label: "Verify", action: "verify", style: "approve" },
            { label: "Suspend", action: "suspend", style: "reject", needsReason: true },
          ],
        },
        {
          id: "listings",
          label: "Service Listings",
          entity: "service",
          actions: [
            { label: "Approve", action: "approve", style: "approve" },
            { label: "Reject", action: "reject", style: "reject", needsReason: true },
            { label: "Delete", action: "delete", style: "danger" },
          ],
        },
        {
          id: "bookings",
          label: "Customer Bookings",
          entity: "booking",
        },
        {
          id: "categories",
          label: "Categories",
          entity: "category",
          allowCreateCategory: true,
          createLabel: "New service category",
        },
        {
          id: "reports",
          label: "Complaints",
          entity: "report",
        },
      ]}
    />
  );
}
