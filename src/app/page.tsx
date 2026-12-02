"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Sparkles,
  Play,
  Compass,
  Upload,
  MonitorPlay,
  CalendarCheck,
  PartyPopper,
  Star,
  MapPin,
  CheckCircle2,
  ChevronDown,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import {
  SURPRISE_CATEGORIES,
  DEMO_VENUES,
  CUSTOMER_REVIEWS,
} from "@/lib/demo-data";

const FAQS = [
  {
    q: "How does a SURPRIZO booking get confirmed?",
    a: "Every booking goes through content moderation and real-world venue slot verification. A booking is only marked Confirmed after both Razorpay payment verification and explicit venue partner confirmation succeed.",
  },
  {
    q: "Are my uploaded photos and videos kept private?",
    a: "Yes. All uploaded media is stored in private storage and accessed via time-limited signed URLs. Your content is never displayed publicly unless you explicitly authorize it and the venue approves.",
  },
  {
    q: "What formats and durations are supported on cinema & mall screens?",
    a: "Most 16:9 cinema and mall LED screens support MP4, MOV, JPG, and PNG in Full HD or 4K, with durations from 30 seconds up to 120 seconds.",
  },
  {
    q: "What happens if a venue cannot accommodate my requested slot?",
    a: "If a venue partner declines a slot, your booking status updates to Rejected and any authorized/captured test payment is eligible for a full refund.",
  },
];

export default function HomePage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const cinemaVenues = DEMO_VENUES.filter((v) => v.category === "cinema");
  const mallVenues = DEMO_VENUES.filter((v) => v.category === "mall" || v.category === "billboard");

  return (
    <div className="relative overflow-hidden">
      {/* HERO SECTION */}
      <section className="relative pt-12 pb-24 lg:pt-20 lg:pb-32 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="lg:col-span-6 space-y-7"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-purple-500/10 border border-purple-500/30 text-xs font-medium text-purple-200">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              India&apos;s Luxury Big-Screen Surprise Platform
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08]">
              Some Moments Deserve{" "}
              <span className="text-gradient-luxury">The BIG SCREEN.</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 max-w-xl leading-relaxed">
              Turn your memories into unforgettable surprises. Celebrate your
              favourite people on cinema and mall screens.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link
                href="/studio"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-semibold text-white bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 shadow-xl shadow-purple-600/25 transition"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                Create a Surprise
              </Link>
              <Link
                href="/venues"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl font-semibold text-slate-100 glass-card hover:bg-white/10 transition"
              >
                <Compass className="w-4 h-4 text-blue-400" />
                Explore Experiences
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center gap-2 px-4 py-3.5 rounded-xl text-sm font-medium text-amber-300 hover:text-amber-200 transition"
              >
                <Play className="w-4 h-4 fill-amber-300" />
                Watch How It Works
              </a>
            </div>

            <div className="pt-4 flex flex-wrap items-center gap-6 text-xs text-slate-400">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Private Media & Signed URLs
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-amber-400" />
                Razorpay INR Test Checkout
              </div>
            </div>
          </motion.div>

          {/* CINEMATIC THEATRE SCREEN VISUAL */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.1 }}
            className="lg:col-span-6"
          >
            <div className="relative rounded-3xl p-2 glass-card-gold shadow-2xl shadow-purple-900/30">
              <div className="relative aspect-video rounded-2xl overflow-hidden bg-black">
                <img
                  src="https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?auto=format&fit=crop&w=1200&q=80"
                  alt="Cinema theatre screen displaying a birthday surprise"
                  className="w-full h-full object-cover opacity-55"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6">
                  <span className="px-3 py-1 rounded-full text-[11px] uppercase tracking-[0.2em] bg-amber-500/20 border border-amber-400/40 text-amber-300 mb-3">
                    16:9 Cinema Premiere Preview
                  </span>
                  <h3 className="text-2xl sm:text-3xl font-bold text-white tracking-wide drop-shadow-lg">
                    HAPPY BIRTHDAY, ANANYA!
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-200 mt-2 max-w-md">
                    &ldquo;From late-night chai to conquering your dreams — here&apos;s to your brightest year yet.&rdquo;
                  </p>
                  <div className="mt-4 flex items-center gap-2 text-[11px] text-purple-200 bg-purple-600/30 border border-purple-400/30 px-3 py-1 rounded-full">
                    <MonitorPlay className="w-3.5 h-3.5 text-amber-300" />
                    Orion Luxe Cinema • Audi 1 (Demo)
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* HOW SURPRIZO WORKS */}
      <section id="how-it-works" className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
            Simple 4-Step Flow
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold mt-2">How SURPRIZO Works</h2>
          <p className="text-slate-400 mt-3 text-sm sm:text-base">
            From uploading your favourite memories to watching them light up a massive screen.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              icon: Upload,
              step: "01",
              title: "Create & Upload",
              desc: "Choose an occasion, add your message, and upload photos or videos in our Studio.",
            },
            {
              icon: MonitorPlay,
              step: "02",
              title: "Preview in 16:9",
              desc: "Pick a cinematic template and preview your surprise on a realistic theatre screen.",
            },
            {
              icon: CalendarCheck,
              step: "03",
              title: "Pick Venue & Slot",
              desc: "Select a cinema, mall atrium, or LED billboard, choose your date, and submit.",
            },
            {
              icon: PartyPopper,
              step: "04",
              title: "Confirm & Celebrate",
              desc: "Once venue & Razorpay payment are verified, your big-screen moment is scheduled.",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="glass-card rounded-2xl p-6 hover:border-purple-500/40 transition group"
            >
              <div className="flex items-center justify-between mb-5">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-purple-600/30 to-blue-600/30 border border-white/10 flex items-center justify-center">
                  <item.icon className="w-5 h-5 text-amber-400" />
                </div>
                <span className="text-xs font-mono text-slate-500 group-hover:text-purple-300">
                  STEP {item.step}
                </span>
              </div>
              <h3 className="text-lg font-semibold text-white">{item.title}</h3>
              <p className="text-sm text-slate-400 mt-2 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* POPULAR SURPRISE EXPERIENCES (10 CATEGORIES) */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-purple-400">
              10 Curated Occasions
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold mt-2">
              Popular Surprise Experiences
            </h2>
          </div>
          <Link
            href="/studio"
            className="inline-flex items-center gap-2 text-sm font-semibold text-amber-400 hover:text-amber-300"
          >
            Open Surprise Studio <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
          {SURPRISE_CATEGORIES.map((cat) => (
            <div
              key={cat.slug}
              className="glass-card rounded-2xl overflow-hidden flex flex-col group hover:border-amber-400/40 transition"
            >
              <div className="relative h-40 overflow-hidden">
                <img
                  src={cat.imageUrl}
                  alt={cat.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0b0f1c] via-transparent to-transparent" />
                <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-black/60 backdrop-blur-md border border-white/15 text-amber-300">
                  {cat.tag}
                </span>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-semibold text-white text-base">{cat.name}</h3>
                  <p className="text-xs text-slate-400 mt-1.5 line-clamp-3 leading-relaxed">
                    {cat.description}
                  </p>
                </div>
                <Link
                  href={`/studio?occasion=${cat.slug}`}
                  className="mt-4 w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-purple-600 text-white transition"
                >
                  Create Surprise
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* FEATURED THEATRE SCREENS & MALL DIGITAL SCREENS */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-16">
        <div>
          <div className="flex items-end justify-between mb-8">
            <div>
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-400">
                Demo Theatre Marketplace
              </span>
              <h2 className="text-3xl font-bold mt-1">Featured Theatre Screens</h2>
            </div>
            <Link href="/venues?category=cinema" className="text-sm text-purple-300 hover:text-white">
              View All →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {cinemaVenues.map((venue) => (
              <VenueShowcaseCard key={venue.id} venue={venue} />
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-end justify-between mb-8">
            <div>
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
                High-Footfall Atriums & Billboards
              </span>
              <h2 className="text-3xl font-bold mt-1">Mall Digital Screens</h2>
            </div>
            <Link href="/venues?category=mall" className="text-sm text-purple-300 hover:text-white">
              View All →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {mallVenues.map((venue) => (
              <VenueShowcaseCard key={venue.id} venue={venue} />
            ))}
          </div>
        </div>
      </section>

      {/* CUSTOMER EXPERIENCES */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-purple-400">
            Stories & Testimonials
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold mt-2">Customer Experiences</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {CUSTOMER_REVIEWS.map((rev) => (
            <div key={rev.id} className="glass-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-1 text-amber-400">
                {Array.from({ length: rev.rating }).map((_, idx) => (
                  <Star key={idx} className="w-4 h-4 fill-amber-400" />
                ))}
              </div>
              <p className="text-sm text-slate-200 leading-relaxed">&ldquo;{rev.comment}&rdquo;</p>
              <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
                <span className="font-semibold text-white">{rev.author}</span>
                <span>{rev.occasion} • {rev.city}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* PRICING PLANS */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
            Transparent INR Pricing
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold mt-2">Pricing Plans</h2>
          <p className="text-slate-400 mt-2 text-sm">
            Indicative demo pricing excluding 18% GST. Final pricing depends on venue & slot.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              name: "Mall Spotlight",
              price: "₹4,999",
              duration: "30 Seconds",
              features: [
                "16:9 HD/4K Mall Atrium LED",
                "Up to 6 Photos + Custom Text",
                "QR Shareable Preview",
                "Private Media Storage",
              ],
              featured: false,
            },
            {
              name: "Cinema Premiere",
              price: "₹7,999",
              duration: "60 Seconds",
              features: [
                "4K Laser Cinema Theatre Screen",
                "Photos + Video Reel + Music",
                "All 6 Luxury Templates",
                "Priority Venue Coordination",
              ],
              featured: true,
            },
            {
              name: "Grand Proposal",
              price: "₹12,999",
              duration: "120 Seconds",
              features: [
                "Prime Evening Cinema Slot",
                "Full HD/4K Video + Voice Note",
                "Dedicated Concierge Support",
                "Digital Keepsake & Receipt",
              ],
              featured: false,
            },
          ].map((plan) => (
            <div
              key={plan.name}
              className={`rounded-2xl p-7 flex flex-col justify-between ${
                plan.featured
                  ? "glass-card-gold shadow-xl shadow-amber-500/10"
                  : "glass-card"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-bold text-white">{plan.name}</h3>
                  {plan.featured && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-400/40">
                      Most Popular
                    </span>
                  )}
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-white">{plan.price}</span>
                  <span className="text-xs text-slate-400">/ {plan.duration}</span>
                </div>
                <ul className="mt-6 space-y-3 text-sm text-slate-300">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href="/studio"
                className={`mt-8 w-full py-3 rounded-xl text-center text-sm font-semibold transition ${
                  plan.featured
                    ? "bg-gradient-to-r from-amber-500 to-orange-500 text-black hover:from-amber-400 hover:to-orange-400"
                    : "bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                Start Creating
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-20 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-bold">Frequently Asked Questions</h2>
        </div>
        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="glass-card rounded-2xl overflow-hidden">
                <button
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-6 py-4 text-left flex items-center justify-between gap-4"
                >
                  <span className="font-medium text-white text-sm sm:text-base">{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-slate-300 leading-relaxed border-t border-white/5 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function VenueShowcaseCard({ venue }: { venue: (typeof DEMO_VENUES)[number] }) {
  const minPrice = Math.min(...venue.screens.map((s) => s.basePriceInr));
  return (
    <div className="glass-card rounded-2xl overflow-hidden group hover:border-purple-500/40 transition">
      <div className="relative h-48 overflow-hidden">
        <img
          src={venue.imageUrl}
          alt={venue.name}
          className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0b0f1c] via-transparent to-transparent" />
        <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-amber-500/20 border border-amber-400/40 text-amber-200 backdrop-blur-md">
          Demo Venue
        </span>
      </div>
      <div className="p-5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-white text-lg leading-snug">{venue.name}</h3>
          <span className="text-xs font-semibold text-amber-400 shrink-0">★ {venue.rating}</span>
        </div>
        <p className="text-xs text-slate-400 flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-purple-400" />
          {venue.area}, {venue.city}
        </p>
        <p className="text-xs text-slate-300 line-clamp-2">{venue.description}</p>
        <div className="pt-3 border-t border-white/10 flex items-center justify-between">
          <div>
            <span className="text-[11px] text-slate-400 block">Starting from</span>
            <span className="text-base font-bold text-white">₹{minPrice.toLocaleString("en-IN")}</span>
          </div>
          <Link
            href={`/venues/${venue.id}`}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white transition"
          >
            View & Book
          </Link>
        </div>
      </div>
    </div>
  );
}
