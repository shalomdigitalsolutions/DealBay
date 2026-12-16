import type { Metadata } from "next";
import React from "react";
import { ShoppingFooter } from "@/modules/shopping/components/ShoppingFooter";
import { ShoppingHeader } from "@/modules/shopping/components/ShoppingHeader";

export const metadata: Metadata = {
  title: {
    default: "DealBay Shopping — India's Trusted Online Marketplace",
    template: "%s | DealBay Shopping",
  },
  description:
    "Shop smartphones, electronics, Indian handlooms, fashion, home & kitchen, furniture, and groceries from verified Indian sellers.",
};

export default function ShoppingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div id="top" className="flex min-h-screen flex-col overflow-x-clip bg-[#F7F9FC] text-[#07165B]">
      <ShoppingHeader />
      <main className="flex-1 pb-24 md:pb-0">{children}</main>
      <div className="pb-20 md:pb-0">
        <ShoppingFooter />
      </div>
    </div>
  );
}
