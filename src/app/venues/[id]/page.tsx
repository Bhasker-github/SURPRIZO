import React from "react";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { MapPin, Monitor, Clock, CheckCircle2, ArrowLeft, CalendarCheck } from "lucide-react";
import { fetchVenueById } from "@/lib/catalog";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/client";

export default async function VenueDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isSupabaseConfigured()) {
    throw new Error("Venue listings are unavailable until Supabase is configured.");
  }
  const supabase = await createServerSupabaseClient();
  const venue = await fetchVenueById(id, supabase);
  if (!venue) return notFound();

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <Link
        href="/venues"
        className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Venue Marketplace
      </Link>

      <div className="glass-card rounded-3xl overflow-hidden">
        <div className="relative h-64 sm:h-80">
          <Image
            src={venue.imageUrl}
            alt={venue.name}
            fill
            sizes="(max-width: 640px) 100vw, 1200px"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#06070a] via-black/30 to-transparent" />
          <div className="absolute bottom-6 left-6 right-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/20 border border-amber-400/40 text-amber-200">
                {venue.isDemo ? "Sample Venue Listing" : "Partner Venue"}
              </span>
              <h1 className="text-2xl sm:text-4xl font-bold text-white mt-2">{venue.name}</h1>
              <p className="text-sm text-slate-300 flex items-center gap-1.5 mt-1">
                <MapPin className="w-4 h-4 text-purple-400" />
                {venue.address}
              </p>
            </div>
            <Link
              href={`/book?venueId=${venue.id}`}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold bg-gradient-to-r from-purple-600 to-blue-600 text-white shrink-0"
            >
              <CalendarCheck className="w-4 h-4" /> Request Booking
            </Link>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-8">
          <p className="text-slate-300 leading-relaxed">{venue.description}</p>

          <div>
            <h2 className="text-xl font-semibold mb-4">Available Screens</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {venue.screens.map((scr) => (
                <div key={scr.id} className="rounded-2xl bg-black/40 border border-white/10 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-white">{scr.name}</h3>
                    <span className="text-lg font-bold text-amber-400">
                      ₹{scr.basePriceInr.toLocaleString("en-IN")}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 space-y-1.5">
                    <p className="flex items-center gap-2">
                      <Monitor className="w-3.5 h-3.5 text-blue-400" /> {scr.dimensions} ({scr.aspectRatio})
                    </p>
                    <p className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-purple-400" /> Max Duration: {scr.maxDurationSeconds}s
                    </p>
                    <p className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Formats: {scr.supportedFormats.join(", ")}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-xl font-semibold mb-3">Indicative Daily Time Slots</h2>
            <p className="text-sm text-slate-400">
              Choose a preferred date and time when requesting a booking. The venue must confirm
              availability before your booking is finalized.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
