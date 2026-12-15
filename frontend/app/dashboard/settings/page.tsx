"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function DashboardSettingsPage() {
  const { logout } = useAuth();
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [deactPassword, setDeactPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      await api.post("/users/change-password/", { current_password: currentPassword, new_password: newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setMsg("Password updated successfully.");
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Failed to update password.");
    }
  };

  const deactivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    try {
      await api.post("/users/deactivate/", { password: deactPassword });
      await logout();
      router.push("/");
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Failed to deactivate account.");
    }
  };

  return (
    <div className="space-y-6">
      {msg && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}
      {err && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</div>}

      <form onSubmit={changePassword} className="dealbay-card space-y-4 p-6">
        <h1 className="text-xl font-bold text-[#123B63]">Security &amp; Password</h1>
        <input required type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Current Password" className="dealbay-input max-w-md" />
        <input required type="password" minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New Password (min 8 characters)" className="dealbay-input max-w-md" />
        <button type="submit" className="dealbay-btn-primary">Update Password</button>
      </form>

      <form onSubmit={deactivate} className="dealbay-card space-y-4 border-red-200 p-6">
        <h2 className="text-lg font-bold text-red-700">Deactivate Account</h2>
        <p className="text-sm text-slate-600">Confirm your password to deactivate your DealBay account and end active sessions.</p>
        <input required type="password" value={deactPassword} onChange={(e) => setDeactPassword(e.target.value)} placeholder="Confirm Password" className="dealbay-input max-w-md" />
        <button type="submit" className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700">
          Deactivate My Account
        </button>
      </form>
    </div>
  );
}
