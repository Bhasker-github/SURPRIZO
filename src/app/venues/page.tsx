"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search, MapPin, Monitor, Sparkles, SlidersHorizontal } from "lucide-react";
import { fetchVenues } from "@/lib/catalog";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { Venue } from "@/lib/types";
import { VenueCategory } from "@/lib/types";

const CATEGORIES: { value: "all" | VenueCategory; label: string }[] = [
  { value: "all", label: "All Displays" },
  { value: "cinema", label: "Cinema Theatres" },
  { value: "mall", label: "Shopping Malls" },
  { value: "billboard", label: "Digital LED Billboards" },
  { value: "event_screen", label: "Event Display Screens" },
];

export default function VenuesPage() {
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("All Cities");
  const [category, setCategory] = useState<"all" | VenueCategory>("all");
  const [venues, setVenues] = useState<Venue[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!isSupabaseConfigured()) {
      setErrorMessage("Venue listings are unavailable until Supabase is configured.");
      setLoading(false);
      return;
    }

    void fetchVenues(createClient())
      .then((items) => {
        if (active) setVenues(items);
      })
      .catch((error: unknown) => {
        if (active) {
          setErrorMessage(error instanceof Error ? error.message : "Unable to load venue listings.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filteredVenues = useMemo(() => {
    return venues.filter((v) => {
      const matchesCity = city === "All Cities" || v.city === city;
      const matchesCat = category === "all" || v.category === category;
      const matchesSearch =
        v.name.toLowerCase().includes(search.toLowerCase()) ||
        v.area.toLowerCase().includes(search.toLowerCase()) ||
        v.city.toLowerCase().includes(search.toLowerCase());
      return matchesCity && matchesCat && matchesSearch;
    });
  }, [venues, search, city, category]);

  const cities = useMemo(
    () => ["All Cities", ...Array.from(new Set(venues.map((venue) => venue.city))).sort()],
    [venues]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
            Venue Marketplace
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold mt-1">
            Choose Your Big Screen Venue
          </h1>
          <p className="text-sm text-slate-400 mt-2 max-w-2xl">
            Browse current listings. Every slot request is subject to venue confirmation before it is considered confirmed.
          </p>
        </div>
        <Link
          href="/studio"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-purple-600 hover:bg-purple-500 text-white shrink-0"
        >
          <Sparkles className="w-4 h-4 text-amber-300" />
          Create Surprise First
        </Link>
      </div>

      {/* Filters */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search venue, area, or city..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-purple-500"
            />
          </div>

          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="px-4 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white"
          >
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-purple-400 shrink-0" />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as "all" | VenueCategory)}
              className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Results */}
      {errorMessage ? (
        <div role="alert" className="glass-card rounded-2xl p-8 text-center text-rose-200">
          {errorMessage}
        </div>
      ) : loading ? (
        <div className="glass-card rounded-2xl p-12 text-center text-slate-400" role="status">
          Loading venue listings…
        </div>
      ) : filteredVenues.length === 0 ? (
        <div className="glass-card rounded-2xl p-12 text-center text-slate-400">
          No venues match your current filters. Try changing your search.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredVenues.map((venue) => {
            const minPrice = Math.min(...venue.screens.map((s) => s.basePriceInr));
            const primaryScreen = venue.screens[0];
            return (
              <div
                key={venue.id}
                className="glass-card rounded-2xl overflow-hidden flex flex-col justify-between hover:border-purple-500/40 transition group"
              >
                <div>
                  <div className="relative h-48 overflow-hidden">
                    <Image
                      src={venue.imageUrl}
                      alt={venue.name}
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-black/65 border border-white/15 text-slate-200 uppercase">
                      {venue.category.replace("_", " ")}
                    </span>
                    <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-amber-500/20 border border-amber-400/40 text-amber-200">
                      {venue.isDemo ? "Sample Listing" : "Partner Listing"}
                    </span>
                  </div>

                  <div className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-semibold text-lg text-white leading-snug">
                        {venue.name}
                      </h2>
                      {venue.rating > 0 && (
                        <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-amber-400">
                          ★ {venue.rating}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-purple-400" />
                      {venue.area}, {venue.city}
                    </p>
                    <p className="text-xs text-slate-300 line-clamp-2">{venue.description}</p>
                    <div className="text-xs text-slate-400 flex items-center gap-1.5 pt-1">
                      <Monitor className="w-3.5 h-3.5 text-blue-400" />
                      {primaryScreen.dimensions}
                    </div>
                  </div>
                </div>

                <div className="px-5 py-4 border-t border-white/10 flex items-center justify-between bg-black/20">
                  <div>
                    <span className="text-[11px] text-slate-400 block">From</span>
                    <span className="text-base font-bold text-white">
                      {Number.isFinite(minPrice) ? `₹${minPrice.toLocaleString("en-IN")}` : "Contact"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/venues/${venue.id}`}
                      className="px-3.5 py-2 rounded-xl text-xs font-medium bg-white/10 hover:bg-white/20 text-white"
                    >
                      Details
                    </Link>
                    <Link
                      href={`/book?venueId=${venue.id}`}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white"
                    >
                      Book Slot
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
