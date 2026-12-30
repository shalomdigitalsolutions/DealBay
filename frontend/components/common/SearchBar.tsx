"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Mic, Search } from "lucide-react";

interface SearchBarProps {
  initialQuery?: string;
  placeholder?: string;
  variant?: "mobile" | "desktop";
  targetPath?: string;
  queryParamName?: string;
  city?: string;
  className?: string;
  onSearchSubmit?: (query: string) => void;
}

export function SearchBar({
  initialQuery = "",
  placeholder = "Search Products, Jobs, Services...",
  variant = "mobile",
  targetPath = "/search",
  queryParamName = "q",
  city = "",
  className = "",
  onSearchSubmit,
}: SearchBarProps) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [listening, setListening] = useState(false);

  const buildUrl = (q: string) => {
    const params = new URLSearchParams();
    if (q) params.set(queryParamName, q);
    if (city && city !== "All India") params.set("city", city);
    const qs = params.toString();
    return qs ? `${targetPath}?${qs}` : targetPath;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (onSearchSubmit) {
      onSearchSubmit(trimmed);
      return;
    }
    router.push(buildUrl(trimmed));
  };

  const handleVoiceSearch = () => {
    if (typeof window === "undefined") return;
    const SpeechRecognitionCtor =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;

    if (typeof SpeechRecognitionCtor === "function") {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const recognition = new (SpeechRecognitionCtor as any)();
        recognition.lang = "en-IN";
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;
        setListening(true);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        recognition.onresult = (event: any) => {
          const transcript = event?.results?.[0]?.[0]?.transcript || "";
          setListening(false);
          if (transcript) {
            setQuery(transcript);
            router.push(buildUrl(transcript));
          }
        };
        recognition.onerror = () => setListening(false);
        recognition.onend = () => setListening(false);
        recognition.start();
        return;
      } catch {
        setListening(false);
      }
    }

    // Fallback: toggle visual indicator briefly and focus search input
    setListening(true);
    setTimeout(() => setListening(false), 1200);
  };

  return (
    <form onSubmit={handleSubmit} className={`w-full ${className}`}>
      <div
        className={`flex w-full items-center rounded-full border border-slate-200/80 bg-white transition focus-within:border-[#0879E8] focus-within:ring-2 focus-within:ring-[#0879E8]/15 ${
          variant === "mobile"
            ? "h-11 px-3.5 shadow-search"
            : "h-11 px-4 shadow-sm"
        }`}
      >
        <button
          type="submit"
          aria-label="Submit search"
          className="mr-2.5 flex shrink-0 items-center justify-center text-[#07165B] transition hover:text-[#0879E8]"
        >
          <Search className="h-[19px] w-[19px] stroke-[2.2]" />
        </button>

        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={listening ? "Listening..." : placeholder}
          aria-label={placeholder}
          className="min-w-0 flex-1 bg-transparent text-[13.5px] font-medium text-[#07165B] placeholder:text-slate-500 focus:outline-none sm:text-sm"
        />

        <button
          type="button"
          onClick={handleVoiceSearch}
          aria-label="Voice search"
          title="Voice search"
          className={`ml-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition ${
            listening
              ? "bg-[#FF6500]/15 text-[#FF6500] animate-pulse"
              : "text-[#07165B] hover:bg-slate-100 hover:text-[#0879E8]"
          }`}
        >
          <Mic className="h-[18px] w-[18px] stroke-[2.1]" />
        </button>

        {variant === "desktop" && (
          <button
            type="submit"
            className="ml-1.5 hidden shrink-0 rounded-full bg-[#0879E8] px-4 py-1.5 text-xs font-bold text-white transition hover:bg-[#07165B] lg:inline-flex"
          >
            Search
          </button>
        )}
      </div>
    </form>
  );
}
