"use client";

import React, { useState } from "react";
import { Mic, Search } from "lucide-react";

interface ModuleSearchBarProps {
  value?: string;
  onChange?: (value: string) => void;
  onSubmit?: (value: string) => void;
  placeholder: string;
  className?: string;
}

export function ModuleSearchBar({
  value,
  onChange,
  onSubmit,
  placeholder,
  className = "",
}: ModuleSearchBarProps) {
  const [internalVal, setInternalVal] = useState("");
  const [listening, setListening] = useState(false);

  const currentVal = value !== undefined ? value : internalVal;
  const setVal = (v: string) => {
    if (onChange) onChange(v);
    if (value === undefined) setInternalVal(v);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit?.(currentVal.trim());
  };

  const handleVoice = () => {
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
        setListening(true);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        recognition.onresult = (event: any) => {
          const transcript = event?.results?.[0]?.[0]?.transcript || "";
          setListening(false);
          if (transcript) {
            setVal(transcript);
            onSubmit?.(transcript);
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
    setListening(true);
    setTimeout(() => setListening(false), 1000);
  };

  return (
    <div className={`relative z-20 mx-auto -mt-5 w-full max-w-2xl px-4 sm:px-6 ${className}`}>
      <form onSubmit={handleSubmit}>
        <div className="flex h-11 items-center rounded-full border border-slate-200/80 bg-white px-3.5 shadow-[0_4px_16px_rgba(7,22,91,0.12)] focus-within:border-[#0879E8] focus-within:ring-2 focus-within:ring-[#0879E8]/15 sm:h-12 sm:px-4">
          <button
            type="submit"
            aria-label="Search"
            className="mr-2.5 flex shrink-0 items-center justify-center text-[#07165B] hover:text-[#0879E8]"
          >
            <Search className="h-[18px] w-[18px] stroke-[2.2]" />
          </button>
          <input
            type="search"
            value={currentVal}
            onChange={(e) => setVal(e.target.value)}
            placeholder={listening ? "Listening..." : placeholder}
            aria-label={placeholder}
            className="min-w-0 flex-1 bg-transparent text-[12.5px] font-medium text-[#07165B] placeholder:text-slate-500 focus:outline-none sm:text-sm"
          />
          <button
            type="button"
            onClick={handleVoice}
            aria-label="Voice search"
            className={`ml-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition ${
              listening ? "animate-pulse bg-[#FF6500]/15 text-[#FF6500]" : "text-[#07165B] hover:bg-slate-100"
            }`}
          >
            <Mic className="h-[18px] w-[18px] stroke-[2.1]" />
          </button>
        </div>
      </form>
    </div>
  );
}
