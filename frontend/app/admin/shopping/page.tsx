"use client";

import React from "react";
import { ModuleWorkspace } from "@/components/admin/ModuleWorkspace";

export default function ShoppingAdminPage() {
  return (
    <ModuleWorkspace
      moduleCode="shopping"
      title="Shopping Marketplace Admin"
      description="Manage retail products, categories, sellers, orders, payments, reviews & complaints."
      statConfigs={[
        { key: "total_products", label: "Total Products", accent: "blue" },
        { key: "pending_products", label: "Pending Approval", accent: "orange" },
        { key: "total_sellers", label: "Sellers", accent: "navy" },
        { key: "total_orders", label: "Orders", accent: "blue" },
        { key: "revenue_inr", label: "Revenue (INR)", accent: "green", isCurrency: true },
        { key: "total_reviews", label: "Reviews", accent: "navy" },
        { key: "open_reports", label: "Open Reports", accent: "red" },
      ]}
      tabs={[
        {
          id: "products",
          label: "Products",
          entity: "product",
          actions: [
            { label: "Approve", action: "approve", style: "approve" },
            { label: "Reject", action: "reject", style: "reject", needsReason: true },
            { label: "Remove", action: "delete", style: "danger" },
          ],
        },
        {
          id: "sellers",
          label: "Sellers",
          entity: "seller",
          actions: [
            { label: "Verify", action: "verify", style: "approve" },
            { label: "Suspend", action: "suspend", style: "reject", needsReason: true },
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
          id: "orders",
          label: "Orders & Refunds",
          entity: "order",
          actions: [
            { label: "Mark Shipped", action: "shipped", style: "blue" },
            { label: "Mark Delivered", action: "delivered", style: "approve" },
            { label: "Refund", action: "refunded", style: "danger" },
          ],
        },
        {
          id: "reviews",
          label: "Reviews",
          entity: "review",
          actions: [{ label: "Remove", action: "delete", style: "danger" }],
        },
        {
          id: "reports",
          label: "Reports & Complaints",
          entity: "report",
          actions: [{ label: "Resolve", action: "resolve", style: "approve" }],
        },
      ]}
    />
  );
}
