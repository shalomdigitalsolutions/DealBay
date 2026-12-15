"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Lock, LogIn } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { UserSummary } from "@/types/dealbay";

const loginSchema = z.object({
  identifier: z.string().min(3, "Enter your registered email or 10-digit mobile number"),
  password: z.string().min(1, "Password is required"),
});

type LoginForm = z.infer<typeof loginSchema>;

function LoginInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const nextUrl = sp.get("next") || "/dashboard";
  const { setAuthSession } = useAuth();
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginForm) => {
    setServerError("");
    try {
      const res = await api.post<{
        tokens: { access: string; refresh: string };
        user: UserSummary;
      }>("/auth/login/", values, { skipAuth: true });
      setAuthSession(res.tokens, res.user);
      router.push(nextUrl.startsWith("/") ? nextUrl : "/dashboard");
    } catch (err: unknown) {
      setServerError(err instanceof Error ? err.message : "Login failed.");
    }
  };

  return (
    <div className="dealbay-container flex justify-center py-12">
      <div className="dealbay-card w-full max-w-md p-7">
        <div className="flex items-center gap-2 text-[#1769AA]">
          <Lock className="h-5 w-5" />
          <span className="text-xs font-bold uppercase tracking-wider">One Common DealBay Account</span>
        </div>
        <h1 className="mt-2 text-2xl font-extrabold text-[#123B63]">Sign In to DealBay</h1>
        <p className="mt-1 text-sm text-slate-600">
          Use your registered email or 10-digit Indian mobile number across all six services.
        </p>

        {serverError && <div className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{serverError}</div>}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Email or Mobile Number</label>
            <input
              {...register("identifier")}
              placeholder="e.g. rahul.customer@dealbay.local or 9000000002"
              className="dealbay-input"
            />
            {errors.identifier && <p className="mt-1 text-xs text-red-600">{errors.identifier.message}</p>}
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">Password</label>
              <Link href="/forgot-password" className="text-xs font-semibold text-[#1769AA] hover:underline">
                Forgot password?
              </Link>
            </div>
            <input type="password" {...register("password")} placeholder="••••••••" className="dealbay-input" />
            {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>}
          </div>

          <button type="submit" disabled={isSubmitting} className="dealbay-btn-primary w-full">
            <LogIn className="h-4 w-4" /> {isSubmitting ? "Signing in..." : "Login"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-600">
          New to DealBay?{" "}
          <Link href={`/register?next=${encodeURIComponent(nextUrl)}`} className="font-semibold text-[#1769AA] hover:underline">
            Create one account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="dealbay-container py-12 text-center text-sm text-slate-500">Loading...</div>}>
      <LoginInner />
    </Suspense>
  );
}
