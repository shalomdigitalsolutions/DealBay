"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, MailCheck } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

function VerifyInner() {
  const sp = useSearchParams();
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [identifier, setIdentifier] = useState(sp.get("identifier") || "");
  const [otp, setOtp] = useState(sp.get("otp") || "");
  const [devOtpHint, setDevOtpHint] = useState(sp.get("otp") || "");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const nextUrl = sp.get("next") || "/dashboard";

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    setLoading(true);
    try {
      await api.post("/auth/verify/", { identifier, verification_type: "email", otp }, { skipAuth: true });
      await refreshUser();
      setMsg("Account verified! Redirecting...");
      setTimeout(() => router.push(nextUrl.startsWith("/") ? nextUrl : "/dashboard"), 900);
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Verification failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setErr("");
    try {
      const res = await api.post<{ message: string; dev_verification_otp?: string }>(
        "/auth/resend-otp/",
        { identifier, verification_type: "email" },
        { skipAuth: true }
      );
      if (res.dev_verification_otp) {
        setDevOtpHint(res.dev_verification_otp);
      }
      setMsg("A new verification OTP has been sent.");
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Failed to resend OTP.");
    }
  };

  return (
    <div className="dealbay-container flex justify-center py-12">
      <div className="dealbay-card w-full max-w-md p-7">
        <MailCheck className="h-8 w-8 text-[#1769AA]" />
        <h1 className="mt-2 text-2xl font-extrabold text-[#123B63]">Verify Your Account</h1>
        <p className="mt-1 text-sm text-slate-600">Enter the 6-digit OTP sent to your registered email address.</p>

        {devOtpHint && (
          <div className="mt-3 rounded-xl border border-blue-200 bg-[#EAF3FC] p-3 text-xs text-[#123B63]">
            Development Mode OTP: <strong className="font-mono">{devOtpHint}</strong>
          </div>
        )}
        {msg && <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}
        {err && <div className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</div>}

        <form onSubmit={handleVerify} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Email or Mobile</label>
            <input required value={identifier} onChange={(e) => setIdentifier(e.target.value)} className="dealbay-input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">6-Digit OTP</label>
            <input required value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="123456" className="dealbay-input" />
          </div>
          <button type="submit" disabled={loading} className="dealbay-btn-primary w-full">
            <CheckCircle2 className="h-4 w-4" /> {loading ? "Verifying..." : "Verify Account"}
          </button>
        </form>

        <button onClick={handleResend} className="mt-4 w-full text-center text-xs font-semibold text-[#1769AA] hover:underline">
          Resend verification OTP
        </button>
      </div>
    </div>
  );
}

export default function VerifyAccountPage() {
  return (
    <Suspense fallback={<div className="dealbay-container py-12 text-center text-sm text-slate-500">Loading...</div>}>
      <VerifyInner />
    </Suspense>
  );
}
