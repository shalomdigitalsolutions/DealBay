import React from "react";
import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-[#123B63] text-blue-100">
      <div className="dealbay-container py-12">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="inline-block rounded-2xl bg-white px-3.5 py-2 shadow-sm">
              <img
                src="/images/dealbay-logo.png"
                alt="DealBay India — Everything You Need, One Place"
                className="h-10 w-auto"
              />
            </div>
            <p className="mt-4 text-sm leading-relaxed text-blue-200/90">
              India&apos;s unified multi-service digital marketplace connecting consumers, verified sellers, B2B
              manufacturers, job seekers, families, local professionals, and learners under one secure account.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">Marketplace Modules</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/shopping" className="hover:text-white">Shopping Marketplace</Link></li>
              <li><Link href="/b2b" className="hover:text-white">B2B Wholesale & Suppliers</Link></li>
              <li><Link href="/jobs" className="hover:text-white">Jobs & Recruitment</Link></li>
              <li><Link href="/matrimony" className="hover:text-white">Matrimony & Matchmaking</Link></li>
              <li><Link href="/services" className="hover:text-white">Local Services</Link></li>
              <li><Link href="/education" className="hover:text-white">Digital Skills & Training</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">Account & Partners</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/login" className="hover:text-white">Common Login</Link></li>
              <li><Link href="/register" className="hover:text-white">Create One Account</Link></li>
              <li><Link href="/dashboard" className="hover:text-white">My Dashboard</Link></li>
              <li><Link href="/shopping/seller" className="hover:text-white">Become a Seller</Link></li>
              <li><Link href="/b2b/suppliers" className="hover:text-white">Register B2B Business</Link></li>
              <li><Link href="/services/providers" className="hover:text-white">Join as Service Provider</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">Company & Trust</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/about" className="hover:text-white">About DealBay</Link></li>
              <li><Link href="/explore" className="hover:text-white">Explore Marketplace</Link></li>
              <li><Link href="/help" className="hover:text-white">Help & Safety Guidelines</Link></li>
              <li><Link href="/contact" className="hover:text-white">Contact Support</Link></li>
              <li><Link href="/privacy-policy" className="hover:text-white">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-white">Terms of Service</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-blue-900/70 pt-6 text-xs text-blue-200 sm:flex-row">
          <p>© {new Date().getFullYear()} DealBay Digital Marketplace (India). All rights reserved.</p>
          <p>Demo platform — fictional demonstration listings, identities, and test-mode Razorpay payments.</p>
        </div>
      </div>
    </footer>
  );
}
