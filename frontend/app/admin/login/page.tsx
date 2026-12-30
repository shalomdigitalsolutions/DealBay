"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, KeyRound, Lock, Mail, ShieldCheck } from "lucide-react";
import { useAdminAuth } from "@/lib/adminAuth";

const DEMO_ACCOUNTS = [
  { role: "Super Admin", email: "superadmin@dealbay.local" },
  { role: "Shopping Admin", email: "shopping.admin@dealbay.local" },
  { role: "Classifieds Admin", email: "classifieds.admin@dealbay.local" },
  { role: "B2B Admin", email: "b2b.admin@dealbay.local" },
  { role: "Jobs Admin", email: "jobs.admin@dealbay.local" },
  { role: "Matrimony Admin", email: "matrimony.admin@dealbay.local" },
  { role: "Services Admin", email: "services.admin@dealbay.local" },
  { role: "Training Admin", email: "training.admin@dealbay.local" },
];

function AdminLoginForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const { admin, loading, login } = useAdminAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [showDemo, setShowDemo] = useState(false);

  useEffect(() => {
    if (!loading && admin) {
      router.replace(admin.default_route);
    }
  }, [loading, admin, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      const next = sp.get("next");
      if (next && next.startsWith("/")) {
        if (user.is_super_admin) {
          router.replace(next);
          return;
        }
        if (user.assigned_modules.some((m) => next.startsWith(`/admin/${m}`))) {
          router.replace(next);
          return;
        }
      }
      router.replace(user.default_route);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Invalid administrator credentials.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-[#07165B] via-[#0B2C82] to-[#0879E8] px-4 py-10">
      <div className="w-full max-w-md overflow-hidden rounded-[26px] border border-white/15 bg-white shadow-2xl">
        <div className="bg-[#07165B] px-7 py-7 text-center text-white">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FF7A00] to-[#FF5500] shadow-lg">
            <ShieldCheck className="h-8 w-8 text-white" />
          </div>
          <h1 className="mt-4 text-2xl font-black tracking-tight">
            DealBay <span className="text-[#FFD900]">Admin Portal</span>
          </h1>
          <p className="mt-1 text-xs font-medium text-blue-200">
            Secure Role-Based Access • Super Admin &amp; Module Portals
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-7">
          {error && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="admin-email" className="mb-1.5 block text-xs font-extrabold text-[#07165B]">
              Administrator Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="superadmin@dealbay.local"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm font-medium text-[#07165B] focus:border-[#0879E8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0879E8]/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-password" className="mb-1.5 block text-xs font-extrabold text-[#07165B]">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="admin-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm font-medium text-[#07165B] focus:border-[#0879E8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0879E8]/20"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FF7A00] to-[#FF5500] py-3 text-sm font-extrabold text-white shadow-md transition hover:brightness-105 disabled:opacity-60"
          >
            {submitting ? "Authenticating..." : "Sign In to Admin Portal"} <ArrowRight className="h-4 w-4" />
          </button>

          {/* Dev-only role directory (stripped from production bundles via NODE_ENV guard) */}
          {process.env.NODE_ENV !== "production" && (
            <div className="border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowDemo((v) => !v)}
                className="flex w-full items-center justify-center gap-1.5 text-xs font-bold text-[#0879E8] hover:underline"
              >
                <KeyRound className="h-3.5 w-3.5" />
                {showDemo ? "Hide Local Dev Accounts" : "Local Dev Accounts (Click to Autofill)"}
              </button>
              {showDemo && (
                <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <p className="mb-2 text-[10.5px] font-bold text-slate-500">
                    Development environment accounts only (disabled in production builds).
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {DEMO_ACCOUNTS.map((acc) => (
                      <button
                        key={acc.email}
                        type="button"
                        onClick={() => setEmail(acc.email)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-left text-[10.5px] font-bold text-[#07165B] transition hover:border-[#0879E8] hover:bg-[#E7F6FF]"
                      >
                        {acc.role}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="text-center">
            <Link href="/" className="text-xs font-semibold text-slate-500 hover:text-[#0879E8]">
              ← Back to DealBay India Website
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-[#07165B] text-white">Loading...</div>}>
      <AdminLoginForm />
    </Suspense>
  );
}
