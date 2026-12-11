"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Calendar,
  Clock,
  ShieldCheck,
  CreditCard,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";
import { fetchVenues } from "@/lib/catalog";
import { BookingRecord, SurpriseProject } from "@/lib/types";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

function BookContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialVenueId = searchParams.get("venueId") || "";
  const initialProjectId = searchParams.get("projectId") || "";

  const [projects, setProjects] = useState<SurpriseProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId);
  const [venues, setVenues] = useState<Awaited<ReturnType<typeof fetchVenues>>>([]);
  const [venueId, setVenueId] = useState(initialVenueId);
  const [screenId, setScreenId] = useState("");
  const minimumSlotDate = (() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`;
  })();
  const [slotDate, setSlotDate] = useState(minimumSlotDate);
  const [slotTime, setSlotTime] = useState("");
  const [slotStates, setSlotStates] = useState<Record<string, "pending" | "confirmed" | "blocked">>({});
  const [duration, setDuration] = useState(60);
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submittedBooking, setSubmittedBooking] = useState<BookingRecord | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedVenue = venues.find((v) => v.id === venueId) || venues[0];
  const selectedScreen = selectedVenue?.screens.find((s) => s.id === screenId) || selectedVenue?.screens[0];

  useEffect(() => {
    let active = true;
    const loadBookingData = async () => {
      if (!isSupabaseConfigured()) {
        setErrorMessage("Booking requests require Supabase to be configured.");
        setLoading(false);
        return;
      }

      const client = createClient();
      const { data: authData, error: authError } = await client.auth.getUser();
      if (authError) throw new Error(`Unable to verify your account: ${authError.message}`);
      if (!authData.user) {
        router.replace("/auth");
        return;
      }

      const [venueItems, projectResult] = await Promise.all([
        fetchVenues(client),
        client
          .from("surprise_projects")
          .select("id, category_slug, template_slug, title, receiver_name, sender_name, personal_message, custom_text, music_track, status, share_code, created_at, surprise_media(id)")
          .eq("user_id", authData.user.id)
          .in("status", ["ready", "submitted"])
          .order("created_at", { ascending: false }),
      ]);
      if (projectResult.error) throw new Error(`Unable to load saved projects: ${projectResult.error.message}`);
      if (!active) return;

      setVenues(venueItems);
      if (!venueItems.some((venue) => venue.id === initialVenueId)) {
        setVenueId(venueItems[0]?.id || "");
      }
      setProjects((projectResult.data || []).map((project) => ({
        id: project.id,
        categorySlug: project.category_slug,
        templateSlug: project.template_slug,
        title: project.title,
        receiverName: project.receiver_name,
        senderName: project.sender_name,
        personalMessage: project.personal_message,
        customText: project.custom_text || "",
        musicTrack: project.music_track || "",
        media: (project.surprise_media || []).map((item) => ({
          id: item.id,
          name: "",
          type: "image" as const,
          url: "",
          sizeBytes: 0,
        })),
        status: project.status,
        shareCode: project.share_code,
        createdAt: project.created_at,
      })));
      if (!projectResult.data?.some((project) => project.id === initialProjectId)) {
        setSelectedProjectId(projectResult.data?.[0]?.id || "");
      }
    };

    void loadBookingData()
      .catch((error: unknown) => {
        if (active) setErrorMessage(error instanceof Error ? error.message : "Unable to load booking data.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [initialProjectId, initialVenueId, router]);

  useEffect(() => {
    if (!selectedScreen?.id || !slotDate || !isSupabaseConfigured()) {
      setSlotStates({});
      return;
    }
    let active = true;
    void createClient()
      .rpc("get_screen_slot_availability", {
        p_screen_id: selectedScreen.id,
        p_slot_date: slotDate,
      })
      .then(({ data, error }) => {
        if (!active || error || !Array.isArray(data)) return;
        const map: Record<string, "pending" | "confirmed" | "blocked"> = {};
        for (const row of data as Array<{ slot_time: string; slot_state: "pending" | "confirmed" | "blocked" }>) {
          map[row.slot_time] = row.slot_state;
        }
        setSlotStates(map);
      });
    return () => {
      active = false;
    };
  }, [selectedScreen?.id, slotDate]);

  useEffect(() => {
    if (!selectedVenue) return;
    setScreenId(selectedVenue.screens[0]?.id || "");
  }, [venueId, venues, selectedVenue]);

  useEffect(() => {
    if (!selectedScreen) return;
    if (duration > selectedScreen.maxDurationSeconds) {
      setDuration(selectedScreen.maxDurationSeconds >= 60 ? 60 : 30);
    }
  }, [duration, selectedScreen]);

  const durationMultiplier = duration === 30 ? 0.75 : duration === 120 ? 1.5 : 1;
  const baseAmount = selectedScreen ? Math.round(selectedScreen.basePriceInr * durationMultiplier) : 0;
  const gstAmount = Math.round(baseAmount * 0.18);
  const totalAmount = baseAmount + gstAmount;

  const handleSubmitBooking = async () => {
    if (!consent || !selectedVenue || !selectedScreen || !selectedProjectId || !slotTime.trim()) return;
    setSubmitting(true);
    setErrorMessage(null);

    const project = projects.find((p) => p.id === selectedProjectId);

    try {
      const { data: bookingData, error } = await createClient().rpc("create_booking_request", {
        p_project_id: selectedProjectId,
        p_screen_id: selectedScreen.id,
        p_slot_date: slotDate,
        p_slot_time: slotTime.trim(),
        p_duration_seconds: duration,
        p_consent_accepted: consent,
      });
      if (error) throw new Error(`Unable to submit booking request: ${error.message}`);
      if (!bookingData) throw new Error("The booking request was not returned by the database.");

      const newBooking: BookingRecord = {
        id: bookingData.id,
        bookingReference: bookingData.booking_reference,
        projectId: project?.id || selectedProjectId,
        projectTitle: project?.title || "",
        venueId: selectedVenue.id,
        venueName: selectedVenue.name,
        screenName: selectedScreen.name,
        city: selectedVenue.city,
        slotDate: bookingData.slot_date,
        slotTime: bookingData.slot_time,
        campaignDurationSeconds: bookingData.campaign_duration_seconds,
        baseAmountInr: bookingData.base_amount_inr,
        gstAmountInr: bookingData.gst_amount_inr,
        totalAmountInr: bookingData.total_amount_inr,
        status: bookingData.status,
        paymentStatus: "unpaid",
        isDemoBooking: selectedVenue.isDemo,
        createdAt: bookingData.created_at,
      };

      setSubmittedBooking(newBooking);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "The booking could not be submitted."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="max-w-6xl mx-auto px-4 py-16 text-center text-slate-400">Loading booking options…</div>;
  }

  if (!selectedVenue || venues.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold">Booking unavailable</h1>
        <p role="alert" className="text-sm text-slate-400">
          {errorMessage || "No active venue listings are available right now."}
        </p>
        <Link href="/venues" className="inline-flex px-5 py-3 rounded-xl bg-purple-600 text-white">
          Browse venues
        </Link>
      </div>
    );
  }

  if (submittedBooking) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <div className="glass-card-gold rounded-3xl p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8 text-amber-400" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold">Booking Request Received</h1>
          <p className="text-sm text-slate-300">
            Reference: <span className="font-mono font-bold text-white">{submittedBooking.bookingReference}</span>
          </p>
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 text-left flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Status: <strong>{submittedBooking.status}</strong>. This is a request, not a confirmed
              booking. The venue must confirm availability. No payment has been taken.
            </span>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              onClick={() => router.push("/dashboard")}
              className="px-6 py-3 rounded-xl font-semibold bg-purple-600 hover:bg-purple-500 text-white text-sm"
            >
              Track in Customer Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8">
        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
          Booking Request
        </span>
        <h1 className="text-3xl sm:text-4xl font-bold mt-1">Book Your Big Screen Slot</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          <div className="glass-card rounded-2xl p-6 space-y-4">
            <h2 className="font-semibold text-lg">1. Select Surprise Project</h2>
            {projects.length === 0 ? (
              <div className="p-4 rounded-xl bg-white/5 border border-white/10 text-xs text-slate-300 flex items-center justify-between">
                <span>No ready surprise project found. Create and save a project before requesting a booking.</span>
                <Link href="/studio" className="text-amber-400 font-semibold hover:underline">
                  Open Studio →
                </Link>
              </div>
            ) : (
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-black/40 border border-white/15 text-sm text-white"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} (For {p.receiverName})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="glass-card rounded-2xl p-6 space-y-4">
            <h2 className="font-semibold text-lg">2. Select Venue, Screen & Slot</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Venue</label>
                <select
                  value={venueId}
                  onChange={(e) => setVenueId(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white"
                >
                  {venues.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.city})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Screen</label>
                <select
                  value={screenId}
                  onChange={(e) => setScreenId(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white"
                >
                  {selectedVenue.screens.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (₹{s.basePriceInr.toLocaleString("en-IN")})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="flex items-center gap-1.5 text-xs text-slate-400 mb-1.5">
                  <Calendar className="w-3.5 h-3.5" /> Date
                </label>
                <input
                  type="date"
                  value={slotDate}
                  onChange={(e) => setSlotDate(e.target.value)}
                  min={minimumSlotDate}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="flex items-center gap-1.5 text-xs text-slate-400 mb-1.5">
                  <Clock className="w-3.5 h-3.5" /> Time Slot
                </label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {(selectedVenue.availableSlots.length > 0
                    ? selectedVenue.availableSlots
                    : ["11:30 AM Interval", "02:30 PM Matinee", "06:30 PM Prime", "09:45 PM Night"]
                  ).map((slot) => {
                    const state = slotStates[slot];
                    const unavailable = Boolean(state);
                    const selected = slotTime === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={unavailable}
                        onClick={() => setSlotTime(slot)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                          unavailable
                            ? "cursor-not-allowed border-rose-500/20 bg-rose-500/10 text-rose-300/70 line-through"
                            : selected
                              ? "border-amber-400 bg-amber-400 text-slate-950"
                              : "border-white/15 bg-black/40 text-slate-200 hover:border-amber-400/50"
                        }`}
                      >
                        {slot}{state ? ` (${state})` : ""}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={slotTime}
                  onChange={(e) => setSlotTime(e.target.value)}
                  placeholder="Select above or enter slot"
                  maxLength={64}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Duration</label>
                <select
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white"
                >
                  <option value={30} disabled={(selectedScreen?.maxDurationSeconds ?? 0) < 30}>30 Seconds</option>
                  <option value={60} disabled={(selectedScreen?.maxDurationSeconds ?? 0) < 60}>60 Seconds</option>
                  <option value={120} disabled={(selectedScreen?.maxDurationSeconds ?? 0) < 120}>120 Seconds</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* PRICE BREAKDOWN & CHECKOUT */}
        <div className="lg:col-span-5">
          <div className="glass-card-gold rounded-2xl p-6 space-y-5 sticky top-24">
            <h2 className="font-semibold text-lg">Estimated Price (INR)</h2>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between text-slate-300">
                <span>Screen Slot ({duration}s)</span>
                <span>₹{baseAmount.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>GST (18%)</span>
                <span>₹{gstAmount.toLocaleString("en-IN")}</span>
              </div>
              <div className="pt-3 border-t border-white/15 flex justify-between text-lg font-bold text-white">
                <span>Estimated total</span>
                <span className="text-amber-400">₹{totalAmount.toLocaleString("en-IN")}</span>
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 rounded border-white/20 bg-black/40"
              />
              <span>
                I confirm I own rights to the uploaded media, consent to moderation, and
                understand that bookings require venue partner confirmation.
              </span>
            </label>

            {errorMessage && (
              <p role="alert" className="rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {errorMessage}
              </p>
            )}

            <button
              onClick={handleSubmitBooking}
              disabled={!consent || submitting || !selectedProjectId || !slotTime.trim() || !selectedScreen}
              className="w-full py-3.5 rounded-xl font-semibold text-white bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 disabled:opacity-40 flex items-center justify-center gap-2 transition"
            >
              <CreditCard className="w-4 h-4" />
              {submitting ? "Submitting request…" : "Submit Booking Request"}
              <ArrowRight className="w-4 h-4" />
            </button>

            <p className="text-[11px] text-slate-400 flex items-center gap-1.5 justify-center">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              No payment is collected until venue availability is confirmed.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function BookPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-slate-400">Loading Booking...</div>}>
      <BookContent />
    </Suspense>
  );
}
