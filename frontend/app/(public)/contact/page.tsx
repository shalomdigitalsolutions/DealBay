"use client";

import React, { useState } from "react";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { Mail, MapPin, Phone, Send } from "lucide-react";

export default function ContactPage() {
  const { user } = useAuth();
  const [subject, setSubject] = useState("");
  const [moduleName, setModuleName] = useState("general");
  const [message, setMessage] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setStatusMsg("");
    if (!user) {
      setErrorMsg("Please log in to submit a tracked support ticket.");
      return;
    }
    setSubmitting(true);
    try {
      await api.post("/support-tickets/", { subject, module: moduleName, message });
      setStatusMsg("Your support ticket has been submitted. Track responses in your dashboard.");
      setSubject("");
      setMessage("");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to submit ticket.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dealbay-container grid grid-cols-1 gap-8 py-10 lg:grid-cols-12">
      <div className="lg:col-span-5">
        <div className="dealbay-card p-6">
          <h1 className="text-2xl font-extrabold text-[#123B63]">Contact DealBay Support</h1>
          <p className="mt-2 text-sm text-slate-600">
            Have questions about orders, seller verification, B2B quotations, or privacy settings? Reach our India
            support desk.
          </p>
          <div className="mt-6 space-y-4 text-sm text-slate-700">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-5 w-5 text-[#1769AA]" />
              <div>
                <p className="font-semibold text-slate-900">DealBay India HQ (Demo)</p>
                <p>HITEC City, Madhapur, Hyderabad, Telangana 500081</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="h-5 w-5 text-[#1769AA]" />
              <span>support@dealbay.local</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="h-5 w-5 text-[#1769AA]" />
              <span>+91 40 4000 0000 (Mon–Sat, 9 AM – 7 PM IST)</span>
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7">
        <form onSubmit={handleSubmit} className="dealbay-card space-y-4 p-6">
          <h2 className="text-xl font-bold text-[#123B63]">Submit a Support Ticket</h2>
          {statusMsg && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{statusMsg}</div>}
          {errorMsg && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{errorMsg}</div>}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Module</label>
            <select value={moduleName} onChange={(e) => setModuleName(e.target.value)} className="dealbay-input">
              <option value="general">General / Account</option>
              <option value="shopping">Shopping Marketplace</option>
              <option value="b2b">B2B Marketplace</option>
              <option value="jobs">Jobs &amp; Recruitment</option>
              <option value="matrimony">Matrimony &amp; Matchmaking</option>
              <option value="services">Local Services</option>
              <option value="education">Digital Skills &amp; Training</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Subject</label>
            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Briefly describe your request"
              className="dealbay-input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Message</label>
            <textarea
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Provide order number, listing title, or details..."
              className="dealbay-input"
            />
          </div>
          <button type="submit" disabled={submitting} className="dealbay-btn-primary">
            <Send className="h-4 w-4" /> {submitting ? "Sending..." : "Submit Ticket"}
          </button>
        </form>
      </div>
    </div>
  );
}
