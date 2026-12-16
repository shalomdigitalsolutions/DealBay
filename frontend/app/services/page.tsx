"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  BadgeCheck,
  Calendar,
  Clock,
  Droplets,
  MapPin,
  Paintbrush,
  Scissors,
  Sparkles,
  Star,
  Wind,
  Wrench,
  Zap,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatINR, INDIAN_CITIES, resolveMediaUrl } from "@/lib/utilities";
import { ModuleHeroBanner } from "@/components/modules/ModuleHeroBanner";
import { ModuleSearchBar } from "@/components/modules/ModuleSearchBar";
import { ModuleQuickActions } from "@/components/modules/ModuleQuickActions";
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

  const quickActions = [
    {
      label: "All Services",
      icon: <Wrench className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#F0E3FF] text-[#7E22CE]",
      onClick: () => {
        setSearch("");
        setCategory("");
      },
    },
    {
      label: "AC Repair",
      icon: <Wind className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#E7F6FF] text-[#0879E8]",
      onClick: () => setSearch("AC"),
    },
    {
      label: "Electrician",
      icon: <Zap className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#FFF2B8] text-[#EA580C]",
      onClick: () => setSearch("Electrician"),
    },
    {
      label: "Plumbing",
      icon: <Droplets className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#E7F6FF] text-[#0284C7]",
      onClick: () => setSearch("Plumb"),
    },
    {
      label: "Cleaning",
      icon: <Sparkles className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#DFFFE5] text-[#16A34A]",
      onClick: () => setSearch("Cleaning"),
    },
    {
      label: "Salon & Home",
      icon: <Scissors className="h-4 w-4 sm:h-5 sm:w-5" />,
      iconBg: "bg-[#FFE4F1] text-[#D81B7A]",
      href: "/services/providers",
    },
  ];

  return (
    <div className="bg-[#F7F9FC] pb-10">
      <ModuleHeroBanner
        theme="services"
        icon={<Paintbrush className="h-6 w-6 sm:h-8 sm:w-8" />}
        titlePrefix="Local"
        titleHighlight="Services"
        subtitle="Beauty | Salon | Home Services | Verified Repairs"
        image="/images/services/providers/home-cleaning.jpg"
        imageAlt="DealBay Verified Local Service Experts"
        ctaSlot={
          <>
            <Link href="/services/providers" className="dealbay-btn-orange px-4 py-2 text-xs">
              Become a Provider
            </Link>
            <Link href="/dashboard/bookings" className="rounded-full bg-white px-4 py-2 text-xs font-extrabold text-[#07165B] hover:bg-[#FFD900]">
              My Bookings
            </Link>
          </>
        }
      />

      <ModuleSearchBar
        value={search}
        onChange={setSearch}
        onSubmit={(val) => setSearch(val)}
        placeholder="Search Electrician, Plumber, AC Repair, Salon..."
      />

      <ModuleQuickActions items={quickActions} />

      <div className="mx-auto mt-6 w-full max-w-7xl px-2.5 sm:px-6 lg:px-8">
        <div className="dealbay-card grid grid-cols-1 gap-3 p-3.5 sm:grid-cols-3 sm:p-4">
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

        {msg && <div className="mt-4 rounded-2xl bg-emerald-50 p-3.5 text-sm font-medium text-emerald-700">{msg}</div>}
        {err && <div className="mt-4 rounded-2xl bg-red-50 p-3.5 text-sm font-medium text-red-700">{err}</div>}

        <div className="mt-6 flex items-center justify-between">
          <h2 className="text-base font-black text-[#07165B] sm:text-xl">Book Trusted Local Experts</h2>
          <Link href="/services/providers" className="text-xs font-bold text-[#0879E8] hover:underline sm:text-sm">
            Verified Providers →
          </Link>
        </div>

        {isLoading ? (
          <p className="mt-6 text-sm text-slate-500">Loading services...</p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {servicesRes?.results?.map((svc) => (
              <div key={svc.id} className="dealbay-card-hover flex flex-col justify-between overflow-hidden">
                <div>
                  <img
                    src={resolveMediaUrl(svc.image_url, "/images/modules/services.png")}
                    alt={svc.title}
                    className="aspect-[16/10] w-full object-cover"
                  />
                  <div className="p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#F0E3FF] px-2.5 py-0.5 text-[11px] font-bold text-[#6B21A8]">
                        {svc.category_name}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF2B8] px-2.5 py-0.5 text-xs font-bold text-[#07165B]">
                        <Star className="h-3 w-3 fill-[#FF6500] text-[#FF6500]" /> {svc.rating_avg}
                      </span>
                    </div>
                    <h3 className="mt-2 text-sm font-extrabold text-[#07165B] sm:text-base">{svc.title}</h3>
                    <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-slate-600">
                      {svc.provider_name} {svc.provider_verified && <BadgeCheck className="h-3.5 w-3.5 text-[#0879E8]" />}
                    </p>
                    <p className="mt-2 line-clamp-2 text-xs text-slate-600">{svc.description}</p>
                    <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                      <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-[#0879E8]" /> {svc.city}</span>
                      <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-[#0879E8]" /> {svc.duration_minutes} mins</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 p-4">
                  <div>
                    <span className="text-base font-black text-[#07165B] sm:text-lg">{formatINR(svc.base_price)}</span>
                    <span className="ml-1 text-xs text-slate-500">{svc.price_unit}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!user) return router.push("/login?next=/services");
                      setBookingService(svc);
                    }}
                    className="dealbay-btn-orange px-4 py-2 text-xs"
                  >
                    <Calendar className="h-3.5 w-3.5" /> Book Now
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {bookingService && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#07165B]/50 p-4 backdrop-blur-sm">
          <form onSubmit={handleBook} className="dealbay-card w-full max-w-md space-y-4 p-6">
            <h3 className="text-lg font-extrabold text-[#07165B]">Book: {bookingService.title}</h3>
            <p className="text-xs text-slate-600">
              Provider: <strong>{bookingService.provider_name}</strong> • {formatINR(bookingService.base_price)}
            </p>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#07165B]">Preferred Date</label>
              <input type="date" required value={bookingDate} onChange={(e) => setBookingDate(e.target.value)} className="dealbay-input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#07165B]">Time Slot</label>
              <select value={timeSlot} onChange={(e) => setTimeSlot(e.target.value)} className="dealbay-input">
                <option value="09:00 AM - 11:00 AM">09:00 AM - 11:00 AM</option>
                <option value="10:00 AM - 12:00 PM">10:00 AM - 12:00 PM</option>
                <option value="02:00 PM - 04:00 PM">02:00 PM - 04:00 PM</option>
                <option value="04:00 PM - 06:00 PM">04:00 PM - 06:00 PM</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#07165B]">Service Address</label>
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
