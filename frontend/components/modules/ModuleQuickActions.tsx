"use client";

import React from "react";
import Link from "next/link";

export interface QuickActionItem {
  label: string;
  icon: React.ReactNode;
  iconBg?: string;
  href?: string;
  onClick?: () => void;
}

export function ModuleQuickActions({ items }: { items: QuickActionItem[] }) {
  return (
    <section className="mx-auto mt-3 w-full max-w-7xl px-2.5 sm:mt-5 sm:px-6 lg:px-8">
      <div className="grid grid-cols-6 gap-1.5 sm:gap-3">
        {items.map((item) => {
          const content = (
            <div className="flex h-full flex-col items-center justify-start rounded-2xl border border-slate-100 bg-white px-1 py-2 text-center shadow-[0_2px_10px_rgba(7,22,91,0.06)] transition hover:-translate-y-0.5 hover:border-[#0879E8]/40 hover:shadow-card sm:px-2.5 sm:py-3.5">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-xl sm:h-11 sm:w-11 ${
                  item.iconBg || "bg-[#E7F6FF] text-[#0879E8]"
                }`}
              >
                {item.icon}
              </div>
              <span className="mt-1.5 line-clamp-2 text-[9px] font-extrabold leading-[1.15] text-[#07165B] min-[390px]:text-[9.5px] sm:mt-2 sm:text-xs">
                {item.label}
              </span>
            </div>
          );

          if (item.onClick) {
            return (
              <button key={item.label} type="button" onClick={item.onClick} className="text-left focus:outline-none">
                {content}
              </button>
            );
          }

          return (
            <Link key={item.label} href={item.href || "#"}>
              {content}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
