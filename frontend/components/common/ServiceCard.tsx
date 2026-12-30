"use client";

import React from "react";
import Link from "next/link";
import { Briefcase, ChevronRight, GraduationCap, ShoppingCart, Tag } from "lucide-react";
import type { ServiceCardData, ServiceCardTheme } from "@/data/servicesNav";

export type { ServiceCardData, ServiceCardTheme } from "@/data/servicesNav";
export { DEALBAY_SERVICES } from "@/data/servicesNav";

function ServiceEmblem({ id }: { id: ServiceCardTheme }) {
  switch (id) {
    case "classifieds":
      return <Tag className="h-6 w-6 text-white stroke-[2.2]" />;
    case "shopping":
      return <ShoppingCart className="h-6 w-6 text-white stroke-[2.2]" />;
    case "b2b":
      return (
        <svg viewBox="0 0 36 28" fill="none" className="h-7 w-8 text-white" aria-hidden="true">
          <path
            d="M4 11L9.5 6.5L15 10.5L21 6.5L26.5 11L32 8.5V18L26 21.5L20 17.5L15 21.5L9.5 18L4 19.5V11Z"
            fill="currentColor"
            fillOpacity="0.2"
          />
          <path
            d="M6.5 11.5L11.5 7.5C12.3 6.9 13.4 7 14.1 7.7L17.5 11C18.2 11.7 19.3 11.7 20 11L23 8C23.8 7.2 25 7.2 25.8 7.9L29.5 11.2M7 17.5L12.5 21.5C13.3 22.1 14.4 22 15.1 21.3L16 20.4M29 17.5L23.5 21.5C22.7 22.1 21.6 22 20.9 21.3L19.5 19.9M14.5 14.5L17.5 17.5M18 12.5L21 15.5"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "jobs":
      return <Briefcase className="h-6 w-6 text-white stroke-[2.2]" />;
    case "matrimony":
      return (
        <svg viewBox="0 0 36 32" fill="none" className="h-7 w-8 text-white" aria-hidden="true">
          {/* Heart above couple */}
          <path
            d="M18 9.2C18 9.2 14.2 6.8 14.2 4.6C14.2 3.4 15.2 2.5 16.3 2.5C17.1 2.5 17.7 3 18 3.6C18.3 3 18.9 2.5 19.7 2.5C20.8 2.5 21.8 3.4 21.8 4.6C21.8 6.8 18 9.2 18 9.2Z"
            fill="currentColor"
          />
          {/* Left silhouette */}
          <circle cx="12" cy="14" r="3.2" fill="currentColor" />
          <path
            d="M6.5 26C6.5 21.8 9 19 12 19C15 19 17.5 21.8 17.5 26"
            fill="currentColor"
          />
          {/* Right silhouette */}
          <circle cx="24" cy="14" r="3.2" fill="currentColor" />
          <path
            d="M18.5 26C18.5 21.8 21 19 24 19C27 19 29.5 21.8 29.5 26"
            fill="currentColor"
          />
        </svg>
      );
    case "services":
      return (
        <svg viewBox="0 0 38 32" fill="none" className="h-7 w-8 text-white" aria-hidden="true">
          {/* House */}
          <path
            d="M11 14L19 7.5L27 14V22.5H21.5V17.5H16.5V22.5H11V14Z"
            fill="currentColor"
          />
          {/* Protective hands framing home */}
          <path
            d="M5.5 13C4.8 17.8 6.8 23.2 11.5 25.5L15 27M32.5 13C33.2 17.8 31.2 23.2 26.5 25.5L23 27"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      );
    case "education":
      return <GraduationCap className="h-6 w-6 text-white stroke-[2.2]" />;
  }
}

export function ServiceCard({ service }: { service: ServiceCardData }) {
  return (
    <Link
      href={service.href}
      className={`group relative flex flex-col items-center justify-between rounded-[18px] border px-3 pb-3.5 pt-3 text-center shadow-[0_4px_14px_rgba(7,22,91,0.08)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(7,22,91,0.14)] sm:px-5 sm:pb-5 sm:pt-4 ${service.cardBg}`}
    >
      {/* Top Centered Gradient Icon Container */}
      <div
        className={`flex h-11 w-[70px] items-center justify-center rounded-[14px] shadow-[0_4px_10px_rgba(7,22,91,0.2)] transition-transform duration-200 group-hover:scale-105 sm:h-12 sm:w-20 ${service.iconBg}`}
      >
        <ServiceEmblem id={service.id} />
      </div>

      {/* Title + Circular Arrow */}
      <div className="mt-2.5 flex w-full items-center justify-between gap-1.5 sm:mt-3">
        <div className="min-w-0 flex-1 text-center">
          <h3 className="text-[13.5px] font-extrabold leading-[1.2] text-[#07165B] sm:text-base">
            {service.title}
          </h3>
        </div>
        <span
          aria-hidden="true"
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-[#07165B] shadow-sm transition group-hover:bg-[#FF6500] group-hover:text-white sm:h-7 sm:w-7"
        >
          <ChevronRight className="h-3.5 w-3.5 stroke-[2.8]" />
        </span>
      </div>

      {/* Short Description */}
      <p className="mt-1 line-clamp-2 w-full text-[10.5px] font-semibold leading-snug text-[#07165B]/85 sm:text-xs">
        {service.subtitle}
      </p>
    </Link>
  );
}
