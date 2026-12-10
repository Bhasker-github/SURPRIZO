"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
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
import { fetchCategories, fetchFeaturedReviews, fetchVenues, CustomerReview } from "@/lib/catalog";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { SurpriseCategory, Venue } from "@/lib/types";

const FAQS = [
  {
    q: "How does a SURPRIZOH booking get confirmed?",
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
    a: "If a venue partner declines a slot, the request is rejected. Any completed payment requires support-assisted refund review.",
  },
];

export default function HomePage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [categories, setCategories] = useState<SurpriseCategory[]>([]);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!isSupabaseConfigured()) {
      setCatalogError("Catalog is unavailable until Supabase is configured.");
      return;
    }

    const client = createClient();
    void Promise.all([
      fetchCategories(client),
      fetchVenues(client),
      fetchFeaturedReviews(client),
    ])
      .then(([loadedCategories, loadedVenues, loadedReviews]) => {
        if (!active) return;
        setCategories(loadedCategories);
        setVenues(loadedVenues);
        setReviews(loadedReviews);
      })
      .catch((error: unknown) => {
        if (active) {
          setCatalogError(error instanceof Error ? error.message : "Unable to load the catalog.");
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const cinemaVenues = useMemo(() => venues.filter((v) => v.category === "cinema"), [venues]);
  const mallVenues = useMemo(
    () => venues.filter((v) => v.category === "mall" || v.category === "billboard"),
    [venues]
  );
  const pricedScreens = useMemo(
    () =>
      venues
        .flatMap((venue) => venue.screens.map((screen) => ({ venue, screen })))
        .sort((a, b) => a.screen.basePriceInr - b.screen.basePriceInr)
        .slice(0, 3),
    [venues]
  );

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
                Payment is requested only after venue confirmation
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
                <Image
                  src="https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?auto=format&fit=crop&w=1200&q=80"
                  alt="Cinema theatre screen displaying a birthday surprise"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="w-full h-full object-cover opacity-55"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6">
                  <span className="px-3 py-1 rounded-full text-[11px] uppercase tracking-[0.2em] bg-amber-500/20 border border-amber-400/40 text-amber-300 mb-3">
                    16:9 Cinema Premiere Preview
                  </span>
                  <h3 className="text-2xl sm:text-3xl font-bold text-white tracking-wide drop-shadow-lg">
                    YOUR MOMENT, ON THE BIG SCREEN
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-200 mt-2 max-w-md">
                    Create a personal tribute for the people who matter most.
                  </p>
                  <div className="mt-4 flex items-center gap-2 text-[11px] text-purple-200 bg-purple-600/30 border border-purple-400/30 px-3 py-1 rounded-full">
                    <MonitorPlay className="w-3.5 h-3.5 text-amber-300" />
                    Explore sample screens and request a preferred slot.
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* HOW SURPRIZOH WORKS */}
      <section id="how-it-works" className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
            Simple 4-Step Flow
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold mt-2">How SURPRIZOH Works</h2>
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
              {categories.length} Curated Occasions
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
          {catalogError ? (
            <p role="alert" className="col-span-full text-center text-sm text-rose-200">{catalogError}</p>
          ) : categories.length === 0 ? (
            <p className="col-span-full text-center text-sm text-slate-400">Occasions will appear here when the catalog is available.</p>
          ) : categories.map((cat) => (
            <div
              key={cat.slug}
              className="glass-card rounded-2xl overflow-hidden flex flex-col group hover:border-amber-400/40 transition"
            >
              <div className="relative h-40 overflow-hidden">
                <Image
                  src={cat.imageUrl}
                  alt={cat.name}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 20vw"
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
                Venue Marketplace
              </span>
              <h2 className="text-3xl font-bold mt-1">Featured Theatre Screens</h2>
            </div>
            <Link href="/venues?category=cinema" className="text-sm text-purple-300 hover:text-white">
              View All →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {cinemaVenues.length ? cinemaVenues.map((venue) => (
              <VenueShowcaseCard key={venue.id} venue={venue} />
            )) : <p className="text-sm text-slate-400">No cinema listings are currently available.</p>}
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
            {mallVenues.length ? mallVenues.map((venue) => (
              <VenueShowcaseCard key={venue.id} venue={venue} />
            )) : <p className="text-sm text-slate-400">No mall or billboard listings are currently available.</p>}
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
          {reviews.length ? reviews.map((rev) => (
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
          )) : <p className="col-span-full text-center text-sm text-slate-400">Verified customer reviews will appear here after publication.</p>}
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
            Prices are loaded from the venue catalog and are subject to confirmation. Taxes are calculated at booking.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {pricedScreens.length ? pricedScreens.map(({ venue, screen }, index) => (
            <div
              key={screen.id}
              className={`rounded-2xl p-7 flex flex-col justify-between ${
                index === 1
                  ? "glass-card-gold shadow-xl shadow-amber-500/10"
                  : "glass-card"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-bold text-white">{screen.name}</h3>
                  {index === 1 && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-400/40">
                      Most Popular
                    </span>
                  )}
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-white">₹{screen.basePriceInr.toLocaleString("en-IN")}</span>
                  <span className="text-xs text-slate-400">/ up to {screen.maxDurationSeconds}s</span>
                </div>
                <ul className="mt-6 space-y-3 text-sm text-slate-300">
                    {[venue.name, `${venue.city} · ${screen.dimensions}`, `Formats: ${screen.supportedFormats.join(", ")}`].map((f) => (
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
                  index === 1
                    ? "bg-gradient-to-r from-amber-500 to-orange-500 text-black hover:from-amber-400 hover:to-orange-400"
                    : "bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                Start Creating
              </Link>
            </div>
          )) : <p className="col-span-full text-center text-sm text-slate-400">Screen prices will appear when venues publish listings.</p>}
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

function VenueShowcaseCard({ venue }: { venue: Venue }) {
  const minPrice = venue.screens.length ? Math.min(...venue.screens.map((s) => s.basePriceInr)) : null;
  return (
    <div className="glass-card rounded-2xl overflow-hidden group hover:border-purple-500/40 transition">
      <div className="relative h-48 overflow-hidden">
        <Image
          src={venue.imageUrl}
          alt={venue.name}
          fill
          sizes="(max-width: 768px) 100vw, 50vw"
          className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0b0f1c] via-transparent to-transparent" />
        <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-amber-500/20 border border-amber-400/40 text-amber-200 backdrop-blur-md">
          {venue.isDemo ? "Sample Listing" : "Partner Listing"}
        </span>
      </div>
      <div className="p-5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-white text-lg leading-snug">{venue.name}</h3>
          {venue.rating > 0 && <span className="text-xs font-semibold text-amber-400 shrink-0">★ {venue.rating}</span>}
        </div>
        <p className="text-xs text-slate-400 flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-purple-400" />
          {venue.area}, {venue.city}
        </p>
        <p className="text-xs text-slate-300 line-clamp-2">{venue.description}</p>
        <div className="pt-3 border-t border-white/10 flex items-center justify-between">
          <div>
            <span className="text-[11px] text-slate-400 block">Starting from</span>
            <span className="text-base font-bold text-white">{minPrice === null ? "Contact" : `₹${minPrice.toLocaleString("en-IN")}`}</span>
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
