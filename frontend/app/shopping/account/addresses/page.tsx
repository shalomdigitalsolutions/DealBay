"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { INDIAN_CITIES, INDIAN_STATES } from "@/lib/utilities";

export default function ShoppingAddressesPage() {
  const { user } = useAuth();
  const [label, setLabel] = useState("Home");
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [phone, setPhone] = useState(user?.mobile || "");
  const [line1, setLine1] = useState("");
  const [city, setCity] = useState("Hyderabad");
  const [state, setState] = useState("Telangana");
  const [pincode, setPincode] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const { data: addresses, refetch } = useQuery({
    queryKey: ["shopping-addresses", user?.id],
    queryFn: () =>
      api.get<{ id: number; label: string; full_name: string; phone: string; address_line1: string; city: string; state: string; pincode: string; is_default: boolean }[]>(
        "/users/addresses/"
      ),
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      await api.post("/users/addresses/", {
        label,
        full_name: fullName || user?.full_name,
        phone: phone || user?.mobile,
        address_line1: line1,
        city,
        state,
        pincode,
        is_default: true,
      });
      setLine1("");
      setPincode("");
      setMsg("Delivery address added.");
      refetch();
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Failed to save address.");
    }
  };

  const handleDelete = async (id: number) => {
    await api.delete(`/users/addresses/${id}/`);
    refetch();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-[#123B63]">My Shopping Addresses</h1>
      {msg && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}
      {err && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</div>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {addresses?.map((a) => (
          <div key={a.id} className="flex items-start justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-sm">
              <span className="rounded bg-[#EAF3FC] px-2 py-0.5 text-[10px] font-bold uppercase text-[#1769AA]">{a.label}</span>
              <p className="mt-1 font-bold text-slate-900">{a.full_name} • {a.phone}</p>
              <p className="text-xs text-slate-600">{a.address_line1}, {a.city}, {a.state} - {a.pincode}</p>
            </div>
            <button type="button" onClick={() => handleDelete(a.id)} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      <form onSubmit={handleCreate} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-extrabold text-[#123B63]">Add New Delivery Address</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <select value={label} onChange={(e) => setLabel(e.target.value)} className="dealbay-input">
            <option value="Home">Home</option>
            <option value="Office">Office</option>
            <option value="Other">Other</option>
          </select>
          <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name" className="dealbay-input" />
          <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit Phone" className="dealbay-input" />
        </div>
        <input required value={line1} onChange={(e) => setLine1(e.target.value)} placeholder="House No, Street, Landmark" className="dealbay-input" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <select value={city} onChange={(e) => setCity(e.target.value)} className="dealbay-input">
            {INDIAN_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={state} onChange={(e) => setState(e.target.value)} className="dealbay-input">
            {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <input required value={pincode} onChange={(e) => setPincode(e.target.value)} maxLength={6} placeholder="6-digit PIN Code" className="dealbay-input" />
        </div>
        <button type="submit" className="dealbay-btn-primary">Save Address</button>
      </form>
    </div>
  );
}
