"use client";

import React from "react";
import { ModuleWorkspace } from "@/components/admin/ModuleWorkspace";

export default function TrainingAdminPage() {
  return (
    <ModuleWorkspace
      moduleCode="training"
      title="Digital Skills & Training Admin"
      description="Manage courses, trainers, student enrollments, progress & completion certificates."
      statConfigs={[
        { key: "total_courses", label: "Courses", accent: "navy" },
        { key: "pending_courses", label: "Pending Courses", accent: "orange" },
        { key: "total_instructors", label: "Instructors", accent: "blue" },
        { key: "total_enrollments", label: "Enrollments", accent: "green" },
        { key: "completed_enrollments", label: "Completed", accent: "green" },
        { key: "open_reports", label: "Reports", accent: "red" },
      ]}
      tabs={[
        {
          id: "courses",
          label: "Courses & Programs",
          entity: "course",
          actions: [
            { label: "Approve", action: "approve", style: "approve" },
            { label: "Reject", action: "reject", style: "reject", needsReason: true },
            { label: "Delete", action: "delete", style: "danger" },
          ],
        },
        {
          id: "instructors",
          label: "Trainers & Instructors",
          entity: "instructor",
          actions: [
            { label: "Verify", action: "verify", style: "approve" },
            { label: "Suspend", action: "suspend", style: "reject", needsReason: true },
          ],
        },
        {
          id: "enrollments",
          label: "Students & Completions",
          entity: "enrollment",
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
