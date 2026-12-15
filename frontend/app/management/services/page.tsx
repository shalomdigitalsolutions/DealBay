"use client";
import React from "react";
import { ModuleApprovalsView } from "@/components/dashboard/ModuleApprovalsView";
export default function AdminServicesPage() {
  return <ModuleApprovalsView defaultModule="services" title="Local Service Providers & Listings Moderation" />;
}
