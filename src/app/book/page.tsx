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
import { DEMO_VENUES } from "@/lib/demo-data";
import { BookingRecord, SurpriseProject } from "@/lib/types";
import { getAccountStorageKey } from "@/lib/account-storage";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

function BookContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialVenueId = searchParams.get("venueId") || DEMO_VENUES[0].id;

  const [projects, setProjects] = useState<SurpriseProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [venueId, setVenueId] = useState(initialVenueId);
  const [screenId, setScreenId] = useState("");
  const [slotDate, setSlotDate] = useState("2026-12-20");
  const [slotTime, setSlotTime] = useState("");
  const [duration, setDuration] = useState(60);
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedBooking, setSubmittedBooking] = useState<BookingRecord | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedVenue = DEMO_VENUES.find((v) => v.id === venueId) || DEMO_VENUES[0];
  const selectedScreen =
    selectedVenue.screens.find((s) => s.id === screenId) || selectedVenue.screens[0];

  useEffect(() => {
    let active = true;
    const loadProjects = async () => {
      if (isSupabaseConfigured()) {
        const { data, error } = await createClient().auth.getUser();
        if (error) {
          setErrorMessage(`Unable to verify your account: ${error.message}`);
          return;
        }
        if (data.user) localStorage.setItem("surprizo_account_id", data.user.id);
      }

      try {
        const stored = JSON.parse(
          localStorage.getItem(getAccountStorageKey("surprizo_projects")) || "[]"
        ) as SurpriseProject[];
        if (active) {
          setProjects(stored);
          if (stored.length > 0) setSelectedProjectId(stored[0].id);
        }
      } catch {
        if (active) setErrorMessage("Saved projects could not be read.");
      }
    };

    void loadProjects();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setScreenId(selectedVenue.screens[0].id);
    setSlotTime(selectedVenue.availableSlots[0]);
  }, [venueId, selectedVenue]);

  const durationMultiplier = duration === 30 ? 0.75 : duration === 120 ? 1.5 : 1;
  const baseAmount = Math.round(selectedScreen.basePriceInr * durationMultiplier);
  const gstAmount = Math.round(baseAmount * 0.18);
  const totalAmount = baseAmount + gstAmount;

  const handleSubmitBooking = async () => {
    if (!consent) return;
    setSubmitting(true);
    setErrorMessage(null);

    const ref = `SRP-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const project = projects.find((p) => p.id === selectedProjectId);

    try {
      if (isSupabaseConfigured()) {
        const { data, error } = await createClient().auth.getUser();
        if (error) throw new Error(`Unable to verify your account: ${error.message}`);
        if (!data.user) {
          router.push("/auth");
          return;
        }
        localStorage.setItem("surprizo_account_id", data.user.id);
      }

      const orderRes = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountInr: totalAmount, bookingReference: ref }),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        throw new Error(orderData.error || "Unable to start checkout.");
      }

      const verifyRes = await fetch("/api/payments/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          razorpay_order_id: orderData.orderId,
          demoMode: orderData.demoMode,
        }),
      });
      if (!verifyRes.ok) {
        const verifyData = await verifyRes.json();
        throw new Error(verifyData.error || "Payment verification failed.");
      }

      const newBooking: BookingRecord = {
        id: `bk-${Date.now()}`,
        bookingReference: ref,
        projectId: project?.id || "demo-proj",
        projectTitle: project?.title || "Big Screen Surprise",
        venueId: selectedVenue.id,
        venueName: selectedVenue.name,
        screenName: selectedScreen.name,
        city: selectedVenue.city,
        slotDate,
        slotTime,
        campaignDurationSeconds: duration,
        baseAmountInr: baseAmount,
        gstAmountInr: gstAmount,
        totalAmountInr: totalAmount,
        status: "Awaiting Venue Confirmation",
        paymentStatus: "test_authorized",
        isDemoBooking: true,
        createdAt: new Date().toISOString(),
      };

      const storageKey = getAccountStorageKey("surprizo_bookings");
      const existing = JSON.parse(localStorage.getItem(storageKey) || "[]");
      localStorage.setItem(storageKey, JSON.stringify([newBooking, ...existing]));
      setSubmittedBooking(newBooking);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "The booking could not be submitted."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedBooking) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <div className="glass-card-gold rounded-3xl p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8 text-amber-400" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold">Booking Request Submitted</h1>
          <p className="text-sm text-slate-300">
            Reference: <span className="font-mono font-bold text-white">{submittedBooking.bookingReference}</span>
          </p>
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 text-left flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Status: <strong>{submittedBooking.status}</strong>. Because this is a demo venue
              and Razorpay Test Mode, your booking is not confirmed with a real theatre until
              explicit venue partner confirmation succeeds.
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
          9-Step Booking & Razorpay Test Checkout
        </span>
        <h1 className="text-3xl sm:text-4xl font-bold mt-1">Book Your Big Screen Slot</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          <div className="glass-card rounded-2xl p-6 space-y-4">
            <h2 className="font-semibold text-lg">1. Select Surprise Project</h2>
            {projects.length === 0 ? (
              <div className="p-4 rounded-xl bg-white/5 border border-white/10 text-xs text-slate-300 flex items-center justify-between">
                <span>No saved surprise yet. Create one in Studio or use a sample.</span>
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
                <label className="block text-xs text-slate-400 mb-1.5">Venue (Demo)</label>
                <select
                  value={venueId}
                  onChange={(e) => setVenueId(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white"
                >
                  {DEMO_VENUES.map((v) => (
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
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="flex items-center gap-1.5 text-xs text-slate-400 mb-1.5">
                  <Clock className="w-3.5 h-3.5" /> Time Slot
                </label>
                <select
                  value={slotTime}
                  onChange={(e) => setSlotTime(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white"
                >
                  {selectedVenue.availableSlots.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Duration</label>
                <select
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white"
                >
                  <option value={30}>30 Seconds</option>
                  <option value={60}>60 Seconds</option>
                  <option value={120}>120 Seconds</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* PRICE BREAKDOWN & CHECKOUT */}
        <div className="lg:col-span-5">
          <div className="glass-card-gold rounded-2xl p-6 space-y-5 sticky top-24">
            <h2 className="font-semibold text-lg">Price Breakdown (INR)</h2>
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
                <span>Total Payable</span>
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
              disabled={!consent || submitting}
              className="w-full py-3.5 rounded-xl font-semibold text-white bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 disabled:opacity-40 flex items-center justify-center gap-2 transition"
            >
              <CreditCard className="w-4 h-4" />
              {submitting ? "Processing Test Checkout..." : "Submit Booking (Razorpay Test)"}
              <ArrowRight className="w-4 h-4" />
            </button>

            <p className="text-[11px] text-slate-400 flex items-center gap-1.5 justify-center">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              No card details are stored • Test Mode Active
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
