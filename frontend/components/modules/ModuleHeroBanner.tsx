"use client";

import React from "react";

export type ModuleHeroTheme = "shopping" | "b2b" | "jobs" | "matrimony" | "education" | "services";

const THEME_GRADIENTS: Record<ModuleHeroTheme, string> = {
  shopping: "from-[#0667D0] via-[#0879E8] to-[#0544A8]",
  b2b: "from-[#055CC2] via-[#0879E8] to-[#07165B]",
  jobs: "from-[#0756C9] via-[#0879E8] to-[#07165B]",
  matrimony: "from-[#A70059] via-[#D81B7A] to-[#EC407A]",
  education: "from-[#0557B8] via-[#0879E8] to-[#3B3BC4]",
  services: "from-[#5B21B6] via-[#7E22CE] to-[#0879E8]",
};

export interface ModuleHeroBannerProps {
  theme: ModuleHeroTheme;
  icon: React.ReactNode;
  titlePrefix?: string;
  titleHighlight?: string;
  subtitle: string;
  image: string;
  imageAlt: string;
  ctaSlot?: React.ReactNode;
}

export function ModuleHeroBanner({
  theme,
  icon,
  titlePrefix,
  titleHighlight,
  subtitle,
  image,
  imageAlt,
  ctaSlot,
}: ModuleHeroBannerProps) {
  return (
    <div className="mx-auto w-full max-w-7xl px-2.5 pt-1.5 sm:px-6 sm:pt-4 lg:px-8">
      <div
        className={`relative overflow-hidden rounded-[20px] bg-gradient-to-r ${THEME_GRADIENTS[theme]} shadow-[0_6px_22px_rgba(7,22,91,0.18)] md:rounded-[26px]`}
      >
        {/* Background lifestyle / module photo */}
        <img
          src={image}
          alt={imageAlt}
          className="absolute inset-0 h-full w-full object-cover object-right opacity-95"
        />

        {/* Smooth left gradient so white/yellow typography stays super crisp while preserving right imagery */}
        <div
          className={`pointer-events-none absolute inset-y-0 left-0 w-[72%] bg-gradient-to-r ${THEME_GRADIENTS[theme]} opacity-95 sm:w-[64%]`}
          style={{
            maskImage: "linear-gradient(to right, black 55%, transparent 100%)",
            WebkitMaskImage: "linear-gradient(to right, black 55%, transparent 100%)",
          }}
        />

        <div className="relative z-10 flex min-h-[124px] items-center px-3.5 pb-7 pt-3.5 sm:min-h-[160px] sm:px-8 sm:pb-9 sm:pt-6 md:min-h-[210px] md:px-10">
          <div className="flex max-w-[74%] items-start gap-2.5 sm:max-w-[66%] sm:gap-4">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-white backdrop-blur-sm sm:h-14 sm:w-14">
              {icon}
            </div>
            <div className="min-w-0">
              <h1 className="text-[19px] font-black italic leading-[1.12] tracking-tight text-white drop-shadow-sm min-[390px]:text-[21px] sm:text-3xl lg:text-4xl">
                {titlePrefix && <span>{titlePrefix} </span>}
                {titleHighlight && <span className="text-[#FFD900]">{titleHighlight}</span>}
              </h1>
              <p className="mt-1 line-clamp-2 text-[11px] font-semibold leading-snug text-blue-50 sm:mt-1.5 sm:text-sm md:text-base">
                {subtitle}
              </p>
              {ctaSlot && <div className="mt-3 hidden md:flex md:flex-wrap md:gap-2.5">{ctaSlot}</div>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
