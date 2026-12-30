"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { Header } from "@/components/header/Header";
import { Footer } from "@/components/footer/Footer";
import { BottomMobileNav } from "@/components/navigation/BottomMobileNav";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "";
  const isAdminPortalRoute =
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/super-admin" ||
    pathname.startsWith("/super-admin/");

  if (isAdminPortalRoute) {
    return <>{children}</>;
  }

  return (
    <>
      <Header />
      <main className="flex-1 pb-24 md:pb-0">{children}</main>
      <div className="pb-20 md:pb-0">
        <Footer />
      </div>
      <BottomMobileNav />
    </>
  );
}
