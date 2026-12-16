"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

export interface CategoryTileItem {
  label: string;
  image?: string;
  icon?: React.ReactNode;
  tileBg?: string;
  href?: string;
  onClick?: () => void;
}

interface ModuleCategoryGridProps {
  title: string;
  titleIcon?: React.ReactNode;
  viewAllHref?: string;
  viewAllLabel?: string;
  columns: 4 | 5 | 6;
  items: CategoryTileItem[];
}

export function ModuleCategoryGrid({
  title,
  titleIcon,
  viewAllHref = "#",
  viewAllLabel = "View All",
  columns,
  items,
}: ModuleCategoryGridProps) {
  const gridColsClass =
    columns === 4
      ? "grid-cols-4 gap-2 sm:gap-3.5 lg:grid-cols-8"
      : columns === 5
      ? "grid-cols-5 gap-1.5 sm:gap-3 lg:grid-cols-5 xl:grid-cols-10"
      : "grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-3.5";

  return (
    <section className="mx-auto mt-5 w-full max-w-7xl px-2.5 sm:mt-7 sm:px-6 lg:px-8">
      <div className="mb-2.5 flex items-center justify-between gap-2 sm:mb-3.5">
        <h2 className="flex items-center gap-1.5 text-[15px] font-black tracking-tight text-[#07165B] sm:text-xl">
          {titleIcon && <span className="shrink-0">{titleIcon}</span>}
          <span>{title}</span>
        </h2>
        <Link
          href={viewAllHref}
          className="inline-flex shrink-0 items-center gap-0.5 text-xs font-extrabold text-[#07165B] hover:text-[#0879E8] sm:text-sm"
        >
          {viewAllLabel} <ChevronRight className="h-3.5 w-3.5 stroke-[2.6]" />
        </Link>
      </div>

      <div className={`grid ${gridColsClass}`}>
        {items.map((item) => {
          const inner = (
            <div
              className={`flex h-full flex-col items-center justify-between rounded-2xl border border-slate-100 p-1.5 text-center shadow-[0_2px_8px_rgba(7,22,91,0.05)] transition hover:-translate-y-0.5 hover:border-[#0879E8]/40 hover:shadow-card sm:p-3 ${
                item.tileBg || "bg-white"
              }`}
            >
              {item.image ? (
                <div className="flex h-12 w-full items-center justify-center overflow-hidden rounded-xl bg-[#F7F9FC] sm:h-16">
                  <img src={item.image} alt={item.label} className="h-full w-full object-cover" />
                </div>
              ) : (
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E7F6FF] text-[#0879E8] sm:h-14 sm:w-14">
                  {item.icon}
                </div>
              )}
              <span className="mt-1.5 line-clamp-2 text-[9px] font-extrabold leading-[1.15] text-[#07165B] min-[390px]:text-[9.5px] sm:mt-2 sm:text-xs">
                {item.label}
              </span>
            </div>
          );

          if (item.onClick) {
            return (
              <button key={item.label} type="button" onClick={item.onClick} className="text-left focus:outline-none">
                {inner}
              </button>
            );
          }

          return (
            <Link key={item.label} href={item.href || "#"}>
              {inner}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
