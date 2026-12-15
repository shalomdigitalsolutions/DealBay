"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Send } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { resolveMediaUrl } from "@/lib/utilities";
import type { BusinessProfile } from "@/types/dealbay";

export default function B2BBusinessesPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [enquiryBiz, setEnquiryBiz] = useState<BusinessProfile | null>(null);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [msg, setMsg] = useState("");

  const { data } = useQuery({
    queryKey: ["b2b-businesses-dir"],
    queryFn: () => api.get<{ results: BusinessProfile[] }>("/b2b/businesses/", { skipAuth: true }),
  });

  const sendEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return router.push("/login?next=/b2b/businesses");
    if (!enquiryBiz) return;
    await api.post("/b2b/enquiries/", { business: enquiryBiz.id, subject, message });
    setMsg(`Enquiry sent to ${enquiryBiz.company_name}.`);
    setEnquiryBiz(null);
    setSubject("");
    setMessage("");
  };

  return (
    <div className="dealbay-container py-10">
      <h1 className="text-2xl font-extrabold text-[#123B63]">B2B Manufacturers &amp; Wholesalers Directory</h1>
      {msg && <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}
      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
        {data?.results?.map((biz) => (
          <div key={biz.id} className="dealbay-card flex flex-col justify-between p-5">
            <div className="flex items-start gap-4">
              <img src={resolveMediaUrl(biz.logo_url, "/images/placeholders/b2b.png")} alt={biz.company_name} className="h-16 w-16 rounded-xl object-cover" />
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-bold text-slate-900">{biz.company_name}</h2>
                  {biz.is_verified && <BadgeCheck className="h-4 w-4 text-[#1769AA]" />}
                </div>
                <p className="text-xs font-semibold text-[#1769AA]">{biz.business_type.toUpperCase()} • {biz.industry}</p>
                <p className="mt-1 text-sm text-slate-600">{biz.description}</p>
                <p className="mt-1 text-xs text-slate-500">{biz.city}, {biz.state} • GST: {biz.gst_number || "Verified"}</p>
              </div>
            </div>
            <button
              onClick={() => {
                if (!user) return router.push("/login?next=/b2b/businesses");
                setEnquiryBiz(biz);
              }}
              className="dealbay-btn-secondary mt-4 w-full"
            >
              Send Business Enquiry
            </button>
          </div>
        ))}
      </div>

      {enquiryBiz && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={sendEnquiry} className="dealbay-card w-full max-w-md space-y-4 p-6">
            <h3 className="text-lg font-bold text-[#123B63]">Enquire with {enquiryBiz.company_name}</h3>
            <input required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" className="dealbay-input" />
            <textarea required rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Your wholesale requirements..." className="dealbay-input" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEnquiryBiz(null)} className="dealbay-btn-secondary">Cancel</button>
              <button type="submit" className="dealbay-btn-primary"><Send className="h-4 w-4" /> Send</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
