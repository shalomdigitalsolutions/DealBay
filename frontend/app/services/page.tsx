"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Calendar, Clock, MapPin, Star } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatINR, INDIAN_CITIES, resolveMediaUrl } from "@/lib/utilities";
import type { ServiceItem } from "@/types/dealbay";

export default function ServicesPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [city, setCity] = useState("");
  const [bookingService, setBookingService] = useState<ServiceItem | null>(null);
  const [bookingDate, setBookingDate] = useState("2026-12-20");
  const [timeSlot, setTimeSlot] = useState("10:00 AM - 12:00 PM");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const { data: categories } = useQuery({
    queryKey: ["service-categories"],
    queryFn: () => api.get<{ id: number; name: string; slug: string }[]>("/services/categories/", { skipAuth: true }),
  });

  const qs = new URLSearchParams();
  if (search) qs.set("search", search);
  if (category) qs.set("category", category);
  if (city) qs.set("city", city);

  const { data: servicesRes, isLoading } = useQuery({
    queryKey: ["services-listings", search, category, city],
    queryFn: () => api.get<{ results: ServiceItem[] }>(`/services/listings/?${qs.toString()}`, { skipAuth: true }),
  });

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return router.push("/login?next=/services");
    if (!bookingService) return;
    setErr("");
    setMsg("");
    try {
      await api.post("/services/bookings/", {
        service: bookingService.id,
        booking_date: bookingDate,
        time_slot: timeSlot,
        service_address: address,
        city: bookingService.city,
        notes,
      });
      setMsg(`Booking requested for ${bookingService.title}! Track acceptance in Dashboard → My Bookings.`);
      setBookingService(null);
      setAddress("");
      setNotes("");
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Booking failed.");
    }
  };

  return (
    <div className="dealbay-container py-8">
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-[#EAF3FC] p-6 sm:flex-row sm:items-center">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#1769AA]">DealBay Local Services</span>
          <h1 className="mt-1 text-2xl font-extrabold text-[#123B63]">Book Verified Home &amp; Technical Experts</h1>
          <p className="mt-1 text-sm text-slate-600">Electricians, plumbers, AC technicians, home cleaning &amp; appliance repair.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/services/providers" className="dealbay-btn-primary">Become a Service Provider</Link>
          <Link href="/dashboard/bookings" className="dealbay-btn-secondary bg-white">My Bookings</Link>
        </div>
      </div>

      <div className="dealbay-card mt-6 grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search electrician, plumber, AC..." className="dealbay-input" />
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="dealbay-input">
          <option value="">All Service Categories</option>
          {categories?.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
        </select>
        <select value={city} onChange={(e) => setCity(e.target.value)} className="dealbay-input">
          <option value="">All Indian Cities</option>
          {INDIAN_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {msg && <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}
      {err && <div className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</div>}

      {isLoading ? (
        <p className="mt-8 text-sm text-slate-500">Loading services...</p>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {servicesRes?.results?.map((svc) => (
            <div key={svc.id} className="dealbay-card flex flex-col justify-between overflow-hidden">
              <div>
                <img
                  src={resolveMediaUrl(svc.image_url, "/images/modules/services.png")}
                  alt={svc.title}
                  className="aspect-[16/10] w-full object-cover"
                />
                <div className="p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#1769AA]">{svc.category_name}</span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700">
                      <Star className="h-3 w-3 fill-amber-500 text-amber-500" /> {svc.rating_avg}
                    </span>
                  </div>
                  <h2 className="mt-1 font-bold text-slate-900">{svc.title}</h2>
                  <p className="mt-1 flex items-center gap-1 text-xs font-medium text-slate-600">
                    {svc.provider_name} {svc.provider_verified && <BadgeCheck className="h-3.5 w-3.5 text-[#1769AA]" />}
                  </p>
                  <p className="mt-2 line-clamp-2 text-xs text-slate-600">{svc.description}</p>
                  <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                    <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {svc.city}</span>
                    <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {svc.duration_minutes} mins</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 p-4">
                <div>
                  <span className="text-lg font-extrabold text-[#123B63]">{formatINR(svc.base_price)}</span>
                  <span className="ml-1 text-xs text-slate-500">{svc.price_unit}</span>
                </div>
                <button
                  onClick={() => {
                    if (!user) return router.push("/login?next=/services");
                    setBookingService(svc);
                  }}
                  className="dealbay-btn-primary px-4 py-2 text-xs"
                >
                  <Calendar className="h-3.5 w-3.5" /> Book Now
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {bookingService && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleBook} className="dealbay-card w-full max-w-md space-y-4 p-6">
            <h3 className="text-lg font-bold text-[#123B63]">Book: {bookingService.title}</h3>
            <p className="text-xs text-slate-600">
              Provider: <strong>{bookingService.provider_name}</strong> • {formatINR(bookingService.base_price)}
            </p>
            <div>
              <label className="mb-1 block text-xs font-semibold">Preferred Date</label>
              <input type="date" required value={bookingDate} onChange={(e) => setBookingDate(e.target.value)} className="dealbay-input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Time Slot</label>
              <select value={timeSlot} onChange={(e) => setTimeSlot(e.target.value)} className="dealbay-input">
                <option value="09:00 AM - 11:00 AM">09:00 AM - 11:00 AM</option>
                <option value="10:00 AM - 12:00 PM">10:00 AM - 12:00 PM</option>
                <option value="02:00 PM - 04:00 PM">02:00 PM - 04:00 PM</option>
                <option value="04:00 PM - 06:00 PM">04:00 PM - 06:00 PM</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Service Address</label>
              <textarea required rows={2} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Flat no, street, landmark, PIN code" className="dealbay-input" />
            </div>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Issue notes (optional)" className="dealbay-input" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setBookingService(null)} className="dealbay-btn-secondary">Cancel</button>
              <button type="submit" className="dealbay-btn-primary">Confirm Booking Request</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
