"use client";

import React, { useState } from "react";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import { api } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<"request" | "reset">("request");
  const [identifier, setIdentifier] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [devOtp, setDevOtp] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      const res = await api.post<{ message: string; dev_reset_otp?: string }>(
        "/auth/forgot-password/",
        { identifier },
        { skipAuth: true }
      );
      if (res.dev_reset_otp) setDevOtp(res.dev_reset_otp);
      setMsg(res.message);
      setStep("reset");
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Failed to send reset OTP.");
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      const res = await api.post<{ message: string }>(
        "/auth/reset-password/",
        { identifier, otp, new_password: newPassword, confirm_password: confirmPassword },
        { skipAuth: true }
      );
      setMsg(res.message);
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Password reset failed.");
    }
  };

  return (
    <div className="dealbay-container flex justify-center py-12">
      <div className="dealbay-card w-full max-w-md p-7">
        <KeyRound className="h-8 w-8 text-[#1769AA]" />
        <h1 className="mt-2 text-2xl font-extrabold text-[#123B63]">Reset Your Password</h1>

        {devOtp && (
          <div className="mt-3 rounded-xl bg-[#EAF3FC] p-3 text-xs text-[#123B63]">
            Development Reset OTP: <strong className="font-mono">{devOtp}</strong>
          </div>
        )}
        {msg && <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}
        {err && <div className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</div>}

        {step === "request" ? (
          <form onSubmit={handleRequest} className="mt-4 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Registered Email or Mobile</label>
              <input
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="email@example.com or 9876543210"
                className="dealbay-input"
              />
            </div>
            <button type="submit" className="dealbay-btn-primary w-full">
              Send Reset OTP
            </button>
          </form>
        ) : (
          <form onSubmit={handleReset} className="mt-4 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Reset OTP</label>
              <input required value={otp} onChange={(e) => setOtp(e.target.value)} className="dealbay-input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">New Password</label>
              <input
                required
                type="password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="dealbay-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Confirm New Password</label>
              <input
                required
                type="password"
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="dealbay-input"
              />
            </div>
            <button type="submit" className="dealbay-btn-primary w-full">
              Update Password
            </button>
          </form>
        )}

        <p className="mt-4 text-center text-sm">
          <Link href="/login" className="font-semibold text-[#1769AA] hover:underline">
            Back to Login
          </Link>
        </p>
      </div>
    </div>
  );
}
