import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  Building2,
  GraduationCap,
  HeartHandshake,
  ShoppingBag,
  Wrench,
} from "lucide-react";

const MODULES = [
  {
    name: "Shopping Marketplace",
    href: "/shopping",
    icon: ShoppingBag,
    img: "/images/modules/shopping.png",
    highlights: ["Multi-vendor Indian retail", "Verified sellers & reviews", "Razorpay test checkout"],
  },
  {
    name: "B2B Marketplace",
    href: "/b2b",
    icon: Building2,
    img: "/images/modules/b2b.png",
    highlights: ["Manufacturers & wholesalers", "MOQ & bulk price tiers", "RFQ & supplier quotations"],
  },
  {
    name: "Jobs & Recruitment",
    href: "/jobs",
    icon: Briefcase,
    img: "/images/modules/jobs.png",
    highlights: ["Indian CTC salary filters", "Resume uploads & tracking", "Employer shortlisting"],
  },
  {
    name: "Matrimony & Matchmaking",
    href: "/matrimony",
    icon: HeartHandshake,
    img: "/images/modules/matrimony.png",
    highlights: ["Strict privacy & photo controls", "Send & accept interests", "Block & report safety"],
  },
  {
    name: "Local Services",
    href: "/services",
    icon: Wrench,
    img: "/images/modules/services.png",
    highlights: ["Electricians, plumbers & AC tech", "Date & time-slot booking", "Verified ratings"],
  },
  {
    name: "Digital Skills & Training",
    href: "/education",
    icon: GraduationCap,
    img: "/images/modules/education.png",
    highlights: ["Structured modules & quizzes", "Protected student lessons", "Completion certificates"],
  },
];

export default function ExplorePage() {
  return (
    <div className="dealbay-container py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-[#123B63]">Explore All DealBay Services</h1>
        <p className="mt-2 text-sm text-slate-600">
          Choose a marketplace module below to browse live approved listings across India.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {MODULES.map((m) => {
          const Icon = m.icon;
          return (
            <div key={m.href} className="dealbay-card-hover flex flex-col overflow-hidden">
              <img src={m.img} alt={m.name} className="aspect-[4/3] w-full object-cover" />
              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <div className="flex items-center gap-2 text-[#1769AA]">
                    <Icon className="h-5 w-5" />
                    <h2 className="text-lg font-bold text-[#123B63]">{m.name}</h2>
                  </div>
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
          );
        })}
      </div>
    </div>
  );
}
