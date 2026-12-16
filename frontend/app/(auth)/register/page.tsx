"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { UserPlus } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { UserSummary } from "@/types/dealbay";

const registerSchema = z
  .object({
    full_name: z.string().min(2, "Full name is required"),
    email: z.string().email("Enter a valid email address"),
    mobile: z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirm_password: z.string(),
    accept_terms: z.boolean().refine((v) => v === true, "You must accept Terms and Privacy Policy"),
  })
  .refine((d) => d.password === d.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

type RegisterForm = z.infer<typeof registerSchema>;

function RegisterInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const nextUrl = sp.get("next") || "/dashboard";
  const { setAuthSession } = useAuth();
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { accept_terms: false },
  });

  const onSubmit = async (values: RegisterForm) => {
    setServerError("");
    try {
      const res = await api.post<{
        tokens: { access: string; refresh: string };
        user: UserSummary;
        dev_verification_otp?: string;
      }>("/auth/register/", values, { skipAuth: true });
      setAuthSession(res.tokens, res.user);
      const otpHint = res.dev_verification_otp ? `&otp=${encodeURIComponent(res.dev_verification_otp)}` : "";
      router.push(
        `/verify-account?identifier=${encodeURIComponent(values.email)}&next=${encodeURIComponent(nextUrl)}${otpHint}`
      );
    } catch (err: unknown) {
      setServerError(err instanceof Error ? err.message : "Registration failed.");
    }
  };

  return (
    <div className="dealbay-container flex justify-center py-10">
      <div className="dealbay-card w-full max-w-lg p-7">
        <span className="rounded-full bg-[#E7F6FF] px-3 py-1 text-xs font-semibold text-[#0879E8]">
          Single DealBay Account
        </span>
        <h1 className="mt-2 text-2xl font-extrabold text-[#07165B]">Create Your DealBay Account</h1>
        <p className="mt-1 text-sm text-slate-600">
          One registration unlocks Shopping, B2B, Jobs, Matrimony, Local Services, and Courses.
        </p>

        {serverError && <div className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{serverError}</div>}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name</label>
            <input {...register("full_name")} placeholder="e.g. Rahul Sharma" className="dealbay-input" />
            {errors.full_name && <p className="mt-1 text-xs text-red-600">{errors.full_name.message}</p>}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Email Address</label>
              <input type="email" {...register("email")} placeholder="rahul@example.com" className="dealbay-input" />
              {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Mobile Number (India)</label>
              <input {...register("mobile")} placeholder="9876543210" maxLength={10} className="dealbay-input" />
              {errors.mobile && <p className="mt-1 text-xs text-red-600">{errors.mobile.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Password</label>
              <input type="password" {...register("password")} placeholder="Min 8 characters" className="dealbay-input" />
              {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Confirm Password</label>
              <input type="password" {...register("confirm_password")} placeholder="Repeat password" className="dealbay-input" />
              {errors.confirm_password && <p className="mt-1 text-xs text-red-600">{errors.confirm_password.message}</p>}
            </div>
          </div>

          <label className="flex items-start gap-2 text-xs text-slate-600">
            <input type="checkbox" {...register("accept_terms")} className="mt-0.5 rounded border-slate-300" />
            <span>
              I accept the{" "}
              <Link href="/terms" className="font-semibold text-[#1769AA] underline">
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link href="/privacy-policy" className="font-semibold text-[#1769AA] underline">
                Privacy Policy
              </Link>
              .
            </span>
          </label>
          {errors.accept_terms && <p className="text-xs text-red-600">{errors.accept_terms.message}</p>}

          <button type="submit" disabled={isSubmitting} className="dealbay-btn-primary w-full">
            <UserPlus className="h-4 w-4" /> {isSubmitting ? "Creating Account..." : "Register"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-600">
          Already registered?{" "}
          <Link href={`/login?next=${encodeURIComponent(nextUrl)}`} className="font-semibold text-[#1769AA] hover:underline">
            Login here
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="dealbay-container py-10 text-center text-sm text-slate-500">Loading...</div>}>
      <RegisterInner />
    </Suspense>
  );
}
