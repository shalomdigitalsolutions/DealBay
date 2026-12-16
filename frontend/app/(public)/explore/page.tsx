import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DEALBAY_SERVICES } from "@/data/servicesNav";
import { ServiceCard } from "@/components/common/ServiceCard";

const MODULE_HIGHLIGHTS = [
  {
    name: "Shopping Marketplace",
    href: "/shopping",
    img: "/images/modules/shopping.png",
    highlights: ["Multi-vendor Indian retail", "Verified sellers & reviews", "Razorpay test checkout"],
  },
  {
    name: "B2B Marketplace",
    href: "/b2b",
    img: "/images/modules/b2b.png",
    highlights: ["Manufacturers & wholesalers", "MOQ & bulk price tiers", "RFQ & supplier quotations"],
  },
  {
    name: "Jobs & Recruitment",
    href: "/jobs",
    img: "/images/modules/jobs.png",
    highlights: ["Indian CTC salary filters", "Resume uploads & tracking", "Employer shortlisting"],
  },
  {
    name: "Matrimony & Matchmaking",
    href: "/matrimony",
    img: "/images/modules/matrimony.png",
    highlights: ["Strict privacy & photo controls", "Send & accept interests", "Block & report safety"],
  },
  {
    name: "Local Services",
    href: "/services",
    img: "/images/modules/services.png",
    highlights: ["Electricians, plumbers & AC tech", "Date & time-slot booking", "Verified ratings"],
  },
  {
    name: "Digital Skills & Training",
    href: "/education",
    img: "/images/modules/education.png",
    highlights: ["Structured modules & quizzes", "Protected student lessons", "Completion certificates"],
  },
];

export default function ExplorePage() {
  return (
    <div className="dealbay-container py-6 sm:py-10">
      {/* Quick Service Grid */}
      <div className="flex items-center justify-center gap-3 sm:gap-4">
        <span className="h-[2.5px] flex-1 max-w-[90px] rounded-full bg-gradient-to-r from-transparent to-[#FF6500] sm:max-w-[160px]" />
        <h1 className="shrink-0 text-xl font-black text-[#07165B] sm:text-3xl">Our Services</h1>
        <span className="h-[2.5px] flex-1 max-w-[90px] rounded-full bg-gradient-to-l from-transparent to-[#FF6500] sm:max-w-[160px]" />
      </div>
      <p className="mt-2 text-center text-xs text-slate-600 sm:text-sm">
        Choose a DealBay marketplace module below to explore live approved listings across India.
      </p>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-7 sm:gap-5 md:grid-cols-3">
        {DEALBAY_SERVICES.map((svc) => (
          <ServiceCard key={svc.id} service={svc} />
        ))}
      </div>

      {/* Detailed Module Previews */}
      <h2 className="mt-12 text-xl font-extrabold text-[#07165B] sm:text-2xl">Explore Inside Each Module</h2>
      <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {MODULE_HIGHLIGHTS.map((m) => (
          <div key={m.href} className="dealbay-card-hover flex flex-col overflow-hidden">
            <img src={m.img} alt={m.name} className="aspect-[4/3] w-full object-cover" />
            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <h3 className="text-lg font-extrabold text-[#07165B]">{m.name}</h3>
                <ul className="mt-3 space-y-1.5 text-sm text-slate-600">
                  {m.highlights.map((h) => (
                    <li key={h}>• {h}</li>
                  ))}
                </ul>
              </div>
              <Link href={m.href} className="dealbay-btn-primary mt-5 w-full">
                Open {m.name} <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
