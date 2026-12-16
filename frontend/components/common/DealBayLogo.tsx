"use client";

import React, { useId } from "react";

interface DealBayLogoProps {
  showTagline?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function DealBayLogo({ showTagline = false, size = "md", className = "" }: DealBayLogoProps) {
  const rawId = useId();
  const uid = rawId.replace(/:/g, "");
  const bagGradId = `dbBagGrad-${uid}`;
  const orangeGradId = `dbOrangeGrad-${uid}`;

  const iconSize = size === "sm" ? "h-8 w-10" : size === "lg" ? "h-11 w-14" : "h-9 w-12";
  const textSize = size === "sm" ? "text-xl" : size === "lg" ? "text-3xl" : "text-[25px]";
  const tagSize = size === "sm" ? "text-[9px]" : size === "lg" ? "text-xs" : "text-[10.5px]";

  return (
    <div className={`inline-flex flex-col items-center select-none ${className}`}>
      <div className="flex items-center gap-1.5">
        {/* DealBay Shopping Bag + Speed Cart Emblem */}
        <svg
          viewBox="0 0 64 52"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`${iconSize} shrink-0`}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={bagGradId} x1="16" y1="12" x2="58" y2="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1CA3FF" />
              <stop offset="55%" stopColor="#0879E8" />
              <stop offset="100%" stopColor="#07165B" />
            </linearGradient>
            <linearGradient id={orangeGradId} x1="4" y1="20" x2="48" y2="42" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFA200" />
              <stop offset="100%" stopColor="#FF5500" />
            </linearGradient>
          </defs>
          {/* Bag Handle */}
          <path
            d="M25 14C25 8.5 30 4 36.5 4C43 4 48 8.5 48 14"
            stroke="#07165B"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {/* Bag Body */}
          <path
            d="M17 15.5C17 13.8 18.4 12.5 20.1 12.5H52.9C54.6 12.5 56 13.8 56 15.5L59 41.5C59.3 44.5 57 47 54 47H19C16 47 13.7 44.5 14 41.5L17 15.5Z"
            fill={`url(#${bagGradId})`}
          />
          {/* Speed Lines on Left */}
          <rect x="4" y="21" width="14" height="3" rx="1.5" fill={`url(#${orangeGradId})`} />
          <rect x="1" y="27" width="15" height="3" rx="1.5" fill={`url(#${orangeGradId})`} />
          <rect x="6" y="33" width="12" height="3" rx="1.5" fill={`url(#${orangeGradId})`} />
          {/* Cart Outline Inside Bag */}
          <path
            d="M21 21H26L29.5 34.5H45.5L48.5 24.5H27.5"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M28 24.5H47L44.5 33H30L28 24.5Z"
            fill={`url(#${orangeGradId})`}
          />
          <circle cx="31.5" cy="39.5" r="2.5" fill="#FFFFFF" />
          <circle cx="43.5" cy="39.5" r="2.5" fill="#FFFFFF" />
        </svg>

        {/* Wordmark */}
        <span className={`${textSize} font-black italic tracking-tight leading-none`}>
          <span className="text-[#07165B]">Deal</span>
          <span className="text-[#FF6500]">Bay</span>
        </span>
      </div>

      {showTagline && (
        <p className={`${tagSize} mt-0.5 font-bold italic tracking-tight leading-tight`}>
          <span className="text-[#07165B]">Everything You Need. </span>
          <span className="text-[#FF6500]">One Place.</span>
        </p>
      )}
    </div>
  );
}
