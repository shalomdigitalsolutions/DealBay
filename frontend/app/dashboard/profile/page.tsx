"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { INDIAN_CITIES, INDIAN_STATES } from "@/lib/utilities";
import { StatusBadge } from "@/components/common/StatusBadge";

export default function DashboardProfilePage() {
  const { user, refreshUser } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [city, setCity] = useState(user?.profile?.city || "Hyderabad");
  const [state, setState] = useState(user?.profile?.state || "Telangana");
  const [pincode, setPincode] = useState(user?.profile?.pincode || "");
  const [bio, setBio] = useState(user?.profile?.bio || "");
  const [roleCode, setRoleCode] = useState("seller");
  const [roleNotes, setRoleNotes] = useState("");
  const [addrLine, setAddrLine] = useState("");
  const [addrPin, setAddrPin] = useState("500081");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const { data: addresses, refetch: refetchAddr } = useQuery({
    queryKey: ["my-addresses", user?.id],
    queryFn: () =>
      api.get<{ id: number; label: string; full_name: string; address_line1: string; city: string; state: string; pincode: string }[]>(
        "/users/addresses/"
      ),
  });

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      await api.patch("/users/profile/", { full_name: fullName, city, state, pincode, bio });
      await refreshUser();
      setMsg("Profile updated successfully.");
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Update failed.");
    }
  };

  const handleRoleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      const res = await api.post<{ message: string }>("/users/roles/request/", {
        role_code: roleCode,
        notes: roleNotes,
      });
      await refreshUser();
      setMsg(res.message);
      setRoleNotes("");
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Role request failed.");
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    try {
      await api.post("/users/addresses/", {
        label: "Home / Office",
        full_name: user?.full_name,
        phone: user?.mobile,
        address_line1: addrLine,
        city,
        state,
        pincode: addrPin,
        is_default: true,
      });
      setAddrLine("");
      refetchAddr();
      setMsg("Delivery address saved.");
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Failed to save address.");
    }
  };

  return (
    <div className="space-y-6">
      {msg && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}
      {err && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</div>}

      <form onSubmit={handleSaveProfile} className="dealbay-card space-y-4 p-6">
        <h1 className="text-xl font-bold text-[#123B63]">My Profile</h1>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name" className="dealbay-input" />
          <input value={pincode} onChange={(e) => setPincode(e.target.value)} placeholder="PIN Code" className="dealbay-input" />
          <select value={city} onChange={(e) => setCity(e.target.value)} className="dealbay-input">
            {INDIAN_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={state} onChange={(e) => setState(e.target.value)} className="dealbay-input">
            {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <textarea rows={2} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Short bio" className="dealbay-input" />
        <button type="submit" className="dealbay-btn-primary">Save Profile</button>
      </form>

      <div className="dealbay-card space-y-4 p-6">
        <h2 className="text-lg font-bold text-[#123B63]">My Roles &amp; Permissions</h2>
        <div className="flex flex-wrap gap-2">
          {user?.roles?.map((r) => (
            <div key={r.id} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-1.5 text-xs">
              <span className="font-semibold text-slate-900">{r.role_name}</span>
              <StatusBadge status={r.status} />
            </div>
          ))}
        </div>
        <form onSubmit={handleRoleRequest} className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
          <select value={roleCode} onChange={(e) => setRoleCode(e.target.value)} className="dealbay-input">
            <option value="seller">Seller</option>
            <option value="business_buyer">Business Buyer</option>
            <option value="supplier">Supplier / Manufacturer</option>
            <option value="job_seeker">Job Seeker</option>
            <option value="employer">Employer</option>
            <option value="matrimony_member">Matrimony Member</option>
            <option value="service_provider">Service Provider</option>
            <option value="instructor">Instructor</option>
          </select>
          <input value={roleNotes} onChange={(e) => setRoleNotes(e.target.value)} placeholder="Verification note (optional)" className="dealbay-input" />
          <button type="submit" className="dealbay-btn-secondary">Request Role</button>
        </form>
      </div>

      <div className="dealbay-card space-y-4 p-6">
        <h2 className="text-lg font-bold text-[#123B63]">Saved Delivery Addresses</h2>
        <div className="space-y-2">
          {addresses?.map((a) => (
            <div key={a.id} className="rounded-xl bg-[#F7F9FC] p-3 text-sm">
              <strong>{a.label}</strong>: {a.address_line1}, {a.city}, {a.state} - {a.pincode}
            </div>
          ))}
        </div>
        <form onSubmit={handleAddAddress} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <input required value={addrLine} onChange={(e) => setAddrLine(e.target.value)} placeholder="Street / Plot / Apartment" className="dealbay-input sm:col-span-2" />
          <input required value={addrPin} onChange={(e) => setAddrPin(e.target.value)} maxLength={6} placeholder="6-digit PIN" className="dealbay-input" />
          <button type="submit" className="dealbay-btn-primary">Add Address</button>
        </form>
      </div>
    </div>
  );
}
