"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown, ShieldCheck, Truck } from "lucide-react";

const FOOTER_GROUPS = [
  {
    id: "care",
    title: "Customer Care",
    links: [
      { label: "About Shopping", href: "/about" },
      { label: "Customer Support", href: "/contact" },
      { label: "Track Your Order", href: "/shopping/account/orders" },
      { label: "Return Policy & Returns", href: "/shopping/account/returns" },
      { label: "Refund Policy", href: "/help" },
    ],
  },
  {
    id: "policies",
    title: "Policies & Shipping",
    links: [
      { label: "Shipping Policy", href: "/help" },
      { label: "Privacy Policy", href: "/privacy-policy" },
      { label: "Terms & Conditions", href: "/terms" },
      { label: "All Categories", href: "/shopping/categories" },
      { label: "Browse Catalog", href: "/shopping/products" },
    ],
  },
  {
    id: "seller",
    title: "Sell & Connect",
    links: [
      { label: "Seller Registration", href: "/shopping/seller", accent: true },
      { label: "Seller Dashboard", href: "/shopping/seller/dashboard" },
      { label: "Manage Inventory", href: "/shopping/seller/products" },
      { label: "Fulfill Customer Orders", href: "/shopping/seller/orders" },
      { label: "Return to Main DealBay Portal", href: "/", portal: true },
    ],
  },
];

export function ShoppingFooter() {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    care: true,
    policies: false,
    seller: false,
  });

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <footer className="mt-12 border-t border-slate-200 bg-[#0F2942] text-slate-300 sm:mt-16">
      <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-8 lg:grid-cols-4">
          {/* Brand Summary */}
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-block rounded-xl bg-white px-3 py-1.5 shadow-sm">
                <img
                  src="/images/dealbay-logo.png"
                  alt="DealBay India — Everything You Need, One Place"
                  className="h-8 w-auto sm:h-9"
                />
              </div>
              <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                Shopping
              </span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-300">
              Shop electronics, handloom textiles, fashion, kitchen appliances, furniture, and organic groceries from
              verified Indian sellers with Razorpay-protected checkout.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-blue-200 sm:gap-4">
              <span className="flex items-center gap-1"><ShieldCheck className="h-4 w-4" /> 100% Verified</span>
              <span className="flex items-center gap-1"><Truck className="h-4 w-4" /> Pan-India Delivery</span>
            </div>
          </div>

          {/* Collapsible Accordion Groups on Mobile, Expanded Columns on sm+ */}
          {FOOTER_GROUPS.map((group) => {
            const isOpen = Boolean(openGroups[group.id]);
            return (
              <div key={group.id} className="border-t border-slate-700/60 pt-4 sm:border-none sm:pt-0">
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between text-left sm:hidden"
                >
                  <span className="text-xs font-bold uppercase tracking-wider text-white">{group.title}</span>
                  <ChevronDown
                    className={`h-4 w-4 text-blue-200 transition-transform ${isOpen ? "rotate-180" : ""}`}
                  />
                </button>
                <h3 className="hidden text-xs font-bold uppercase tracking-wider text-white sm:block">{group.title}</h3>

                <ul className={`${isOpen ? "mt-3 block" : "hidden"} space-y-2 text-xs sm:mt-3 sm:block`}>
                  {group.links.map((lk) => (
                    <li key={lk.label} className={lk.portal ? "pt-2 text-blue-200" : ""}>
                      <Link
                        href={lk.href}
                        className={
                          lk.accent
                            ? "font-semibold text-amber-300 hover:text-amber-200"
                            : lk.portal
                              ? "underline hover:text-white"
                              : "hover:text-white"
                        }
                      >
                        {lk.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-slate-700/70 pt-6 text-center text-xs text-slate-400 sm:mt-10 sm:flex-row sm:text-left">
          <p>© {new Date().getFullYear()} DealBay Shopping India. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            <a href="#top" className="hover:text-white">Back to top</a>
            <span>•</span>
            <span>Instagram</span>
            <span>X / Twitter</span>
            <span>YouTube</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
