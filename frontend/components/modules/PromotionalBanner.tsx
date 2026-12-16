"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";

export interface PromoSlide {
  id: string | number;
  titlePrefix?: string;
  titleHighlight?: string;
  subtitle?: string;
  ctaLabel?: string;
  ctaHref?: string;
  ctaStyle?: "yellow" | "pink" | "orange" | "white";
  image: string;
  imageAlt: string;
  gradientClass: string;
  highlights?: string[];
}

export function PromotionalBanner({
  slides,
  dotCount = 4,
}: {
  slides: PromoSlide[];
  dotCount?: number;
}) {
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % slides.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [slides.length]);

  const current = slides[activeIdx] || slides[0];
  if (!current) return null;

  const ctaClass =
    current.ctaStyle === "pink"
      ? "bg-[#E6007A] text-white hover:brightness-110"
      : current.ctaStyle === "orange"
      ? "bg-[#FF6500] text-white hover:brightness-110"
      : current.ctaStyle === "white"
      ? "bg-white text-[#07165B] hover:bg-[#FFD900]"
      : "bg-[#FFD900] text-[#07165B] hover:brightness-105";

  const dots = Math.max(dotCount, slides.length);

  return (
    <section className="mx-auto mt-3.5 w-full max-w-7xl px-2.5 sm:mt-6 sm:px-6 lg:px-8">
      <div
        className={`relative overflow-hidden rounded-[20px] bg-gradient-to-r ${current.gradientClass} shadow-[0_8px_22px_rgba(7,22,91,0.16)] md:rounded-[24px]`}
      >
        {/* Background image */}
        <img
          src={current.image}
          alt={current.imageAlt}
          className="absolute inset-0 h-full w-full object-cover object-center opacity-95"
        />

        {/* Gradient mask so left headline & right trust pills remain crisp */}
        <div
          className={`pointer-events-none absolute inset-0 bg-gradient-to-r ${current.gradientClass} opacity-90`}
          style={{
            maskImage: "linear-gradient(to right, black 38%, rgba(0,0,0,0.35) 65%, rgba(0,0,0,0.55) 100%)",
            WebkitMaskImage: "linear-gradient(to right, black 38%, rgba(0,0,0,0.35) 65%, rgba(0,0,0,0.55) 100%)",
          }}
        />

        <div className="relative z-10 flex min-h-[132px] items-center justify-between gap-2 px-3.5 py-3.5 sm:min-h-[170px] sm:px-8 sm:py-6 md:min-h-[200px]">
          {/* Left Headline + CTA */}
          <div className="max-w-[54%] sm:max-w-[46%]">
            <h2 className="text-[17px] font-black italic leading-[1.12] tracking-tight text-white drop-shadow-sm min-[390px]:text-[19px] sm:text-3xl">
              {current.titlePrefix && <span className="block">{current.titlePrefix}</span>}
              {current.titleHighlight && (
                <span className="block text-[#FFD900]">{current.titleHighlight}</span>
              )}
            </h2>

            {current.subtitle && (
              <p className="mt-1 hidden text-xs font-medium text-blue-50 sm:block sm:text-sm">
                {current.subtitle}
              </p>
            )}

            {current.ctaLabel && (
              <Link
                href={current.ctaHref || "#"}
                className={`mt-2.5 inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10px] font-extrabold shadow-sm transition sm:mt-4 sm:px-4 sm:py-1.5 sm:text-xs ${ctaClass}`}
              >
                <span>{current.ctaLabel}</span>
                <ChevronRight className="h-3 w-3 stroke-[2.8]" />
              </Link>
            )}
          </div>

          {/* Right Highlight / Trust Checkmark Pills */}
          {current.highlights && current.highlights.length > 0 && (
            <div className="flex shrink-0 flex-col items-end gap-1 sm:gap-1.5">
              {current.highlights.slice(0, 5).map((h) => (
                <span
                  key={h}
                  className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[9px] font-extrabold text-[#07165B] shadow-sm min-[390px]:text-[9.5px] sm:px-3 sm:py-1 sm:text-xs"
                >
                  <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-[#16A34A] text-white">
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  </span>
                  <span className="whitespace-nowrap">{h}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Carousel Dots */}
      <div className="mt-2 flex items-center justify-center gap-1.5">
        {Array.from({ length: dots }).map((_, idx) => {
          const target = idx % slides.length;
          const active = activeIdx === target && idx === activeIdx;
          return (
            <button
              key={idx}
              type="button"
              aria-label={`Slide ${idx + 1}`}
              onClick={() => setActiveIdx(target)}
              className={`h-1.5 rounded-full transition-all ${
                active ? "w-4 bg-[#FF6500]" : "w-1.5 bg-slate-300 hover:bg-slate-400"
              }`}
            />
          );
        })}
      </div>
    </section>
  );
}
