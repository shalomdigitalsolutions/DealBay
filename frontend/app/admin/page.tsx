"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAdminAuth } from "@/lib/adminAuth";

export default function AdminIndexPage() {
  const router = useRouter();
  const { admin, loading } = useAdminAuth();

  useEffect(() => {
    if (!loading) {
      router.replace(admin ? admin.default_route : "/admin/login");
    }
  }, [loading, admin, router]);

  return null;
}
