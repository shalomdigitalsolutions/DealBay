"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LayoutGrid } from "lucide-react";
import { resolveMediaUrl } from "@/lib/utilities";

interface MobileCategoryItemProps {
  label: string;
  href: string;
  imageSrc?: string | null;
  isAllOption?: boolean;
}

export function MobileCategoryItem({ label, href, imageSrc, isAllOption = false }: MobileCategoryItemProps) {
  const FALLBACK_IMAGE = "/images/shopping/promotional/fallback-product.jpg";
  const resolved = resolveMediaUrl(imageSrc, FALLBACK_IMAGE);
  const [src, setSrc] = useState(resolved);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setSrc(resolved);
  }, [resolved]);

  useEffect(() => {
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth === 0) {
      setSrc(FALLBACK_IMAGE);
    }
  }, [src]);

  return (
    <Link
      href={href}
      className="group flex w-[60px] shrink-0 snap-start flex-col items-center py-0.5 min-[360px]:w-[66px] min-[390px]:w-[70px]"
    >
      {isAllOption ? (
        <div className="flex aspect-square h-[54px] w-[54px] items-center justify-center rounded-full border border-blue-200 bg-[#EAF3FC] text-[#1769AA] transition group-active:scale-95 min-[375px]:h-[58px] min-[375px]:w-[58px]">
          <LayoutGrid className="h-5 w-5" />
        </div>
      ) : (
        <div className="aspect-square h-[54px] w-[54px] overflow-hidden rounded-full border border-slate-200/80 bg-slate-50 transition group-active:scale-95 min-[375px]:h-[58px] min-[375px]:w-[58px]">
          <img
            ref={imgRef}
            src={src}
            alt={label}
            width={64}
            height={64}
            loading="eager"
            decoding="async"
            onError={() => {
              if (src !== FALLBACK_IMAGE) setSrc(FALLBACK_IMAGE);
            }}
            className="h-full w-full rounded-full object-cover"
          />
        </div>
      )}
      <span className="mt-1.5 line-clamp-2 text-center text-[11px] font-semibold leading-tight text-[#202124] group-hover:text-[#1769AA] min-[390px]:text-[12px]">
        {label}
      </span>
    </Link>
  );
}
