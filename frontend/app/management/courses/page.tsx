"use client";
import React from "react";
import { ModuleApprovalsView } from "@/components/dashboard/ModuleApprovalsView";
export default function AdminCoursesPage() {
  return <ModuleApprovalsView defaultModule="education" title="Instructors & Courses Moderation" />;
}
