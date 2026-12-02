"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  CalendarCheck,
  FileText,
  Download,
  XCircle,
  MessageSquare,
  Film,
} from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { getAccountStorageKey } from "@/lib/account-storage";
import { BookingRecord, SurpriseProject } from "@/lib/types";

interface DashboardClientProps {
  accountId: string | null;
}

export default function DashboardClient({ accountId }: DashboardClientProps) {
  const router = useRouter();
  const [projects, setProjects] = useState<SurpriseProject[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    const loadAccountData = async () => {
      let activeAccountId = accountId;
      if (!isSupabaseConfigured()) {
        try {
          const demoUser = JSON.parse(localStorage.getItem("surprizo_demo_user") || "null");
          if (!demoUser?.email) {
            router.replace("/auth");
            return;
          }
          activeAccountId = `demo:${demoUser.email.toLowerCase()}`;
          localStorage.setItem("surprizo_account_id", activeAccountId);
        } catch {
          setErrorMessage("Unable to read this demo account.");
          setReady(true);
          return;
        }
      }

      if (!activeAccountId) {
        setErrorMessage("Sign in to view your account data.");
        setReady(true);
        return;
      }

      localStorage.setItem("surprizo_account_id", activeAccountId);

      try {
        const storedProjects = JSON.parse(
          localStorage.getItem(getAccountStorageKey("surprizo_projects")) || "[]"
        ) as SurpriseProject[];
        const storedBookings = JSON.parse(
          localStorage.getItem(getAccountStorageKey("surprizo_bookings")) || "[]"
        ) as BookingRecord[];
        if (active) {
          setProjects(storedProjects);
          setBookings(storedBookings);
        }
      } catch {
        if (active) setErrorMessage("Saved account data could not be read.");
      } finally {
        if (active) setReady(true);
      }
    };

    void loadAccountData();
    return () => {
      active = false;
    };
  }, [accountId, router]);

  const cancelBooking = async (booking: BookingRecord) => {
    if (isSupabaseConfigured()) {
      const { error } = await createClient().rpc("record_user_activity", {
        p_event_type: "payment_cancelled",
        p_booking_reference: booking.bookingReference,
        p_amount_inr: booking.totalAmountInr,
      });

      if (error) {
        setErrorMessage(`Cancellation activity could not be recorded: ${error.message}`);
        return;
      }
    }

    const updatedBookings = bookings.map((item) =>
      item.id === booking.id ? { ...item, status: "Rejected" as const } : item
    );
    setBookings(updatedBookings);
    localStorage.setItem(
      getAccountStorageKey("surprizo_bookings"),
      JSON.stringify(updatedBookings)
    );
  };

  const downloadReceipt = (booking: BookingRecord) => {
    const content = [
      "SURPRIZO - BOOKING RECEIPT (DEMO / TEST MODE)",
      `Reference: ${booking.bookingReference}`,
      `Surprise: ${booking.projectTitle}`,
      `Venue: ${booking.venueName} (${booking.city})`,
      `Screen: ${booking.screenName}`,
      `Slot: ${booking.slotDate} at ${booking.slotTime} (${booking.campaignDurationSeconds}s)`,
      `Base: INR ${booking.baseAmountInr} | GST (18%): INR ${booking.gstAmountInr} | Total: INR ${booking.totalAmountInr}`,
      `Status: ${booking.status}`,
    ].join("\n");

    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${booking.bookingReference}-receipt.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  if (!ready) {
    return <div className="max-w-7xl mx-auto px-4 py-16 text-sm text-slate-400">Loading your account…</div>;
  }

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

      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {errorMessage}
        </p>
      )}

      <p className="text-xs text-slate-500">
        Surprise drafts and demo bookings are saved in this browser and scoped to this signed-in account.
        Live venue and payment records require the production integrations to be configured.
      </p>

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
            {projects.map((project) => (
              <div key={project.id} className="glass-card rounded-2xl p-5 space-y-2">
                <span className="text-[11px] uppercase px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300">
                  {project.status}
                </span>
                <h3 className="font-semibold text-white">{project.title}</h3>
                <p className="text-xs text-slate-400">
                  For {project.receiverName} • {project.media.length} media items
                </p>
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

      <section className="space-y-4">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <CalendarCheck className="w-5 h-5 text-blue-400" /> Booking Requests & History
        </h2>
        {bookings.length === 0 ? (
          <div className="glass-card rounded-2xl p-6 text-sm text-slate-400">
            No bookings have been saved to this account yet.
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((booking) => (
              <div
                key={booking.id}
                className="glass-card rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-amber-400">
                      {booking.bookingReference}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/20 text-blue-200 border border-blue-500/30">
                      {booking.status}
                    </span>
                  </div>
                  <h3 className="font-semibold text-white">{booking.projectTitle}</h3>
                  <p className="text-xs text-slate-400">
                    {booking.venueName} • {booking.screenName} • {booking.slotDate} at{" "}
                    {booking.slotTime}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-base font-bold text-white mr-2">
                    ₹{booking.totalAmountInr.toLocaleString("en-IN")}
                  </span>
                  <button
                    onClick={() => downloadReceipt(booking)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs bg-white/10 hover:bg-white/20"
                  >
                    <Download className="w-3.5 h-3.5" /> Receipt
                  </button>
                  {booking.status !== "Rejected" && (
                    <button
                      onClick={() => void cancelBooking(booking)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs bg-rose-500/15 text-rose-300 hover:bg-rose-500/25"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Cancel
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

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
