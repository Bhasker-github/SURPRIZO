"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Film, Mail, Phone, MapPin, Shield } from "lucide-react";

export function Footer() {
  const pathname = usePathname();
  if (
    pathname.startsWith("/auth") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/network") ||
    pathname.startsWith("/dashboard")
  ) return null;

  return (
    <footer className="border-t border-white/10 bg-[#050608] text-slate-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center">
                <Film className="w-4 h-4 text-amber-300" />
              </div>
              <span className="text-lg font-bold tracking-wider text-white">
                SURPRI<span className="text-amber-400">ZO</span>
              </span>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              Make Their Moment Unforgettable. India&apos;s luxury big-screen surprise
              experience platform for cinema theatres and mall digital displays.
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/25 text-xs text-amber-300">
              <Shield className="w-3.5 h-3.5" />
              Sample Listings · No payment taken on request
            </div>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">
              Platform
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li><Link href="/studio" className="hover:text-white transition">Surprise Creation Studio</Link></li>
              <li><Link href="/venues" className="hover:text-white transition">Venue Marketplace</Link></li>
              <li><Link href="/book" className="hover:text-white transition">Book a Screen</Link></li>
              <li><Link href="/dashboard" className="hover:text-white transition">Customer Dashboard</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">
              Policies & Trust
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li><Link href="/home#faq" className="hover:text-white transition">Content Moderation Policy</Link></li>
              <li><Link href="/home#faq" className="hover:text-white transition">Privacy & Private Media</Link></li>
              <li><Link href="/home#faq" className="hover:text-white transition">Venue Confirmation Terms</Link></li>
              <li><Link href="/home#faq" className="hover:text-white transition">Refund & Cancellation</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">
              Contact
            </h4>
            <ul className="space-y-3 text-sm text-slate-400">
              <li className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-purple-400" />
                <a href="mailto:concierge@surprizo.in" className="hover:text-white">
                  concierge@surprizo.in
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-blue-400" />
                <a href="tel:+918045689000" className="hover:text-white">
                  +91 80 4568 9000
                </a>
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-amber-400" />
                Indiranagar, Bengaluru, India
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} SURPRIZO. All rights reserved.</p>
          <p>
            Sample listings are identified. All booking requests require venue confirmation; payments are not collected at request time.
          </p>
        </div>
      </div>
    </footer>
  );
}
