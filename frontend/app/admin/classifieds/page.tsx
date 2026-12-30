"use client";

import React from "react";
import { ModuleWorkspace } from "@/components/admin/ModuleWorkspace";

export default function ClassifiedsAdminPage() {
  return (
    <ModuleWorkspace
      moduleCode="classifieds"
      title="Classifieds Marketplace Admin"
      description="OLX-style ad moderation: approve, reject, mark sold, flag spam, manage categories & sellers."
      statConfigs={[
        { key: "total_ads", label: "Total Ads", accent: "navy" },
        { key: "active_ads", label: "Active Ads", accent: "green" },
        { key: "pending_ads", label: "Pending Review", accent: "orange" },
        { key: "sold_ads", label: "Sold Ads", accent: "blue" },
        { key: "total_categories", label: "Categories", accent: "navy" },
        { key: "total_sellers", label: "Sellers", accent: "blue" },
        { key: "open_reports", label: "Reported Ads", accent: "red" },
      ]}
      tabs={[
        {
          id: "ads",
          label: "Advertisements",
          entity: "ad",
          actions: [
            { label: "Approve", action: "approve", style: "approve" },
            { label: "Flag Spam", action: "spam", style: "reject", needsReason: true },
            { label: "Mark Sold", action: "sold", style: "blue" },
            { label: "Delete", action: "delete", style: "danger" },
          ],
        },
        {
          id: "categories",
          label: "Categories",
          entity: "category",
          allowCreateCategory: true,
          createLabel: "New category name",
        },
        {
          id: "sellers",
          label: "Buyers & Sellers",
          entity: "seller",
        },
        {
          id: "reports",
          label: "Reported & Suspicious",
          entity: "report",
          actions: [{ label: "Resolve", action: "resolve", style: "approve" }],
        },
      ]}
    />
  );
}
