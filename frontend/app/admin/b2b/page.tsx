"use client";

import React from "react";
import { ModuleWorkspace } from "@/components/admin/ModuleWorkspace";

export default function B2BAdminPage() {
  return (
    <ModuleWorkspace
      moduleCode="b2b"
      title="B2B Marketplace Admin"
      description="Verify businesses & suppliers, approve wholesale listings, monitor bulk enquiries & complaints."
      statConfigs={[
        { key: "total_businesses", label: "Businesses", accent: "navy" },
        { key: "verified_businesses", label: "Verified", accent: "green" },
        { key: "pending_businesses", label: "Pending Review", accent: "orange" },
        { key: "total_products", label: "Wholesale Listings", accent: "blue" },
        { key: "total_enquiries", label: "Bulk Enquiries", accent: "blue" },
        { key: "open_reports", label: "Complaints", accent: "red" },
      ]}
      tabs={[
        {
          id: "businesses",
          label: "Businesses & Suppliers",
          entity: "business",
          actions: [
            { label: "Verify", action: "verify", style: "approve" },
            { label: "Approve", action: "approve", style: "blue" },
            { label: "Reject", action: "reject", style: "reject", needsReason: true },
          ],
        },
        {
          id: "listings",
          label: "Wholesale Products",
          entity: "listing",
          actions: [
            { label: "Approve", action: "approve", style: "approve" },
            { label: "Reject", action: "reject", style: "reject", needsReason: true },
            { label: "Delete", action: "delete", style: "danger" },
          ],
        },
        {
          id: "enquiries",
          label: "Bulk Orders & Enquiries",
          entity: "enquiry",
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
