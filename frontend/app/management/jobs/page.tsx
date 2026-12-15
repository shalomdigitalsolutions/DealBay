"use client";
import React from "react";
import { ModuleApprovalsView } from "@/components/dashboard/ModuleApprovalsView";
export default function AdminJobsPage() {
  return <ModuleApprovalsView defaultModule="jobs" title="Employers & Job Listings Moderation" />;
}
