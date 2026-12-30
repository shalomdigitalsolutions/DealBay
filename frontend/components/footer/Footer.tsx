import React from "react";
import Link from "next/link";
import { DealBayLogo } from "@/components/common/DealBayLogo";

export function Footer() {
  return (
    <footer className="mt-14 border-t border-slate-200 bg-[#07165B] text-blue-100">
      <div className="dealbay-container py-12">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="inline-block rounded-2xl bg-white px-4 py-2.5 shadow-sm">
              <DealBayLogo showTagline size="sm" />
            </div>
            <p className="mt-4 text-sm leading-relaxed text-blue-200/90">
              India&apos;s unified multi-service digital marketplace connecting consumers, verified sellers, B2B
              manufacturers, job seekers, families, local professionals, and learners under one secure account.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#FFD900]">Marketplace Modules</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/classifieds" className="hover:text-white">Classifieds Marketplace</Link></li>
              <li><Link href="/b2b" className="hover:text-white">B2B Wholesale &amp; Suppliers</Link></li>
              <li><Link href="/jobs" className="hover:text-white">Jobs &amp; Recruitment</Link></li>
              <li><Link href="/matrimony" className="hover:text-white">Matrimony &amp; Matchmaking</Link></li>
              <li><Link href="/services" className="hover:text-white">Local Services</Link></li>
              <li><Link href="/education" className="hover:text-white">Digital Skills &amp; Training</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#FFD900]">Account &amp; Partners</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/login" className="hover:text-white">Common Login</Link></li>
              <li><Link href="/register" className="hover:text-white">Create One Account</Link></li>
              <li><Link href="/dashboard" className="hover:text-white">My Dashboard</Link></li>
              <li><Link href="/saved" className="hover:text-white">Saved Items</Link></li>
              <li><Link href="/classifieds/post" className="hover:text-white">Post a Free Ad</Link></li>
              <li><Link href="/b2b/suppliers" className="hover:text-white">Register B2B Business</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#FFD900]">Company &amp; Trust</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/about" className="hover:text-white">About DealBay</Link></li>
              <li><Link href="/explore" className="hover:text-white">Explore All Services</Link></li>
              <li><Link href="/help" className="hover:text-white">Help &amp; Safety Guidelines</Link></li>
              <li><Link href="/contact" className="hover:text-white">Contact Support</Link></li>
              <li><Link href="/privacy-policy" className="hover:text-white">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-white">Terms of Service</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-blue-200 sm:flex-row">
          <p>© {new Date().getFullYear()} DealBay Digital Marketplace (India). All rights reserved.</p>
          <p>Demo platform — fictional demonstration listings, identities, and test-mode Razorpay payments.</p>
        </div>
      </div>
    </footer>
  );
}
