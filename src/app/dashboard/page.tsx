"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Sparkles,
  CalendarCheck,
  FileText,
  Download,
  XCircle,
  MessageSquare,
  Film,
} from "lucide-react";
import { INITIAL_DEMO_BOOKINGS } from "@/lib/demo-data";
import { BookingRecord, SurpriseProject } from "@/lib/types";

export default function CustomerDashboardPage() {
  const [projects, setProjects] = useState<SurpriseProject[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>(INITIAL_DEMO_BOOKINGS);

  useEffect(() => {
    const storedProjects = JSON.parse(localStorage.getItem("surprizo_projects") || "[]");
    setProjects(storedProjects);

    const storedBookings = JSON.parse(localStorage.getItem("surprizo_bookings") || "[]");
    if (storedBookings.length > 0) {
      setBookings([...storedBookings, ...INITIAL_DEMO_BOOKINGS]);
    }
  }, []);

  const cancelBooking = (id: string) => {
    setBookings((prev) =>
      prev.map((b) =>
        b.id === id ? { ...b, status: "Rejected", paymentStatus: "refunded" } : b
      )
    );
  };

  const downloadReceipt = (b: BookingRecord) => {
    const content = [
      "SURPRIZO - BOOKING RECEIPT (DEMO / TEST MODE)",
      `Reference: ${b.bookingReference}`,
      `Surprise: ${b.projectTitle}`,
      `Venue: ${b.venueName} (${b.city})`,
      `Screen: ${b.screenName}`,
      `Slot: ${b.slotDate} at ${b.slotTime} (${b.campaignDurationSeconds}s)`,
      `Base: INR ${b.baseAmountInr} | GST (18%): INR ${b.gstAmountInr} | Total: INR ${b.totalAmountInr}`,
      `Status: ${b.status}`,
    ].join("\n");

    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${b.bookingReference}-receipt.txt`;
    a.click();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-purple-400">
            Customer Portal
          </span>
          <h1 className="text-3xl font-bold mt-1">My Surprises & Bookings</h1>
        </div>
        <Link
          href="/studio"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-purple-600 to-blue-600 text-white"
        >
          <Sparkles className="w-4 h-4 text-amber-300" /> New Surprise
        </Link>
      </div>

      {/* Saved Surprises */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <Film className="w-5 h-5 text-amber-400" /> Saved Surprise Projects
        </h2>
        {projects.length === 0 ? (
          <div className="glass-card rounded-2xl p-6 text-sm text-slate-400">
            No saved drafts yet. Visit the{" "}
            <Link href="/studio" className="text-amber-400 underline">
              Surprise Creation Studio
            </Link>{" "}
            to create one.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {projects.map((p) => (
              <div key={p.id} className="glass-card rounded-2xl p-5 space-y-2">
                <span className="text-[11px] uppercase px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300">
                  {p.status}
                </span>
                <h3 className="font-semibold text-white">{p.title}</h3>
                <p className="text-xs text-slate-400">For {p.receiverName} • {p.media.length} media items</p>
                <Link
                  href="/book"
                  className="inline-block mt-2 text-xs font-semibold text-amber-400 hover:underline"
                >
                  Book a Screen →
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bookings */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <CalendarCheck className="w-5 h-5 text-blue-400" /> Booking Requests & History
        </h2>
        <div className="space-y-4">
          {bookings.map((b) => (
            <div
              key={b.id}
              className="glass-card rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-amber-400">{b.bookingReference}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/20 text-blue-200 border border-blue-500/30">
                    {b.status}
                  </span>
                </div>
                <h3 className="font-semibold text-white">{b.projectTitle}</h3>
                <p className="text-xs text-slate-400">
                  {b.venueName} • {b.screenName} • {b.slotDate} at {b.slotTime}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span className="text-base font-bold text-white mr-2">
                  ₹{b.totalAmountInr.toLocaleString("en-IN")}
                </span>
                <button
                  onClick={() => downloadReceipt(b)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs bg-white/10 hover:bg-white/20"
                >
                  <Download className="w-3.5 h-3.5" /> Receipt
                </button>
                {b.status !== "Rejected" && (
                  <button
                    onClick={() => cancelBooking(b.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs bg-rose-500/15 text-rose-300 hover:bg-rose-500/25"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Cancel
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Support */}
      <div className="glass-card rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <MessageSquare className="w-6 h-6 text-amber-400" />
          <div>
            <h3 className="font-semibold text-white">Need Concierge Help?</h3>
            <p className="text-xs text-slate-400">
              WhatsApp & Email support available for media formatting and venue coordination.
            </p>
          </div>
        </div>
        <a
          href="mailto:concierge@surprizo.in"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20"
        >
          <FileText className="w-3.5 h-3.5" /> Contact Support
        </a>
      </div>
    </div>
  );
}
