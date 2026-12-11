"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Script from "next/script";
import {
  Sparkles,
  CalendarCheck,
  FileText,
  Download,
  XCircle,
  MessageSquare,
  Film,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BookingRecord, BookingStatus, SurpriseProject } from "@/lib/types";
import BookingStatusTimeline from "@/components/BookingStatusTimeline";
import TheatreApplicationForm, { VenueApplicationSummary } from "./TheatreApplicationForm";

interface DashboardClientProps {
  accountId: string;
  role: string;
  application: VenueApplicationSummary | null;
}

interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (response: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) => void;
  modal: { ondismiss: () => void };
}

interface RazorpayCheckoutInstance {
  open(): void;
  on(event: "payment.failed", handler: (response: { error?: { description?: string } }) => void): void;
}

const BOOKING_STATUSES: BookingStatus[] = [
  "Draft",
  "Pending Review",
  "Awaiting Venue Confirmation",
  "Payment Pending",
  "Confirmed",
  "Scheduled",
  "Completed",
  "Rejected",
  "Cancelled",
];

function isVerifiedPaymentResult(
  value: unknown
): value is { bookingStatus: BookingStatus; paymentStatus: "captured" } {
  return (
    typeof value === "object" &&
    value !== null &&
    "bookingStatus" in value &&
    typeof value.bookingStatus === "string" &&
    BOOKING_STATUSES.some((status) => status === value.bookingStatus) &&
    "paymentStatus" in value &&
    value.paymentStatus === "captured"
  );
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayCheckoutInstance;
  }
}

const PAYMENTS_ENABLED = false;

export default function DashboardClient({ accountId, role, application }: DashboardClientProps) {
  const router = useRouter();
  const [projects, setProjects] = useState<SurpriseProject[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [payingBookingId, setPayingBookingId] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let loadingAccountData = false;
    const loadAccountData = async () => {
      if (loadingAccountData) return;
      loadingAccountData = true;
      try {
        const client = createClient();
        const [projectsResult, bookingsResult] = await Promise.all([
          client
            .from("surprise_projects")
            .select("id, category_slug, template_slug, title, receiver_name, sender_name, personal_message, custom_text, music_track, status, share_code, created_at, surprise_media(id, file_name, media_type, file_size_bytes)")
            .eq("user_id", accountId)
            .order("created_at", { ascending: false }),
          client
            .from("bookings")
            .select("id, booking_reference, project_id, venue_id, screen_id, slot_date, slot_time, campaign_duration_seconds, base_amount_inr, gst_amount_inr, total_amount_inr, status, created_at, venues(name, city, is_demo), screens(name), surprise_projects(title), payments(status)")
            .eq("user_id", accountId)
            .order("created_at", { ascending: false }),
        ]);

        if (projectsResult.error) throw new Error(`Unable to load projects: ${projectsResult.error.message}`);
        if (bookingsResult.error) throw new Error(`Unable to load bookings: ${bookingsResult.error.message}`);
        if (!active) return;

        setProjects((projectsResult.data || []).map((project) => ({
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
            name: item.file_name,
            type: item.media_type === "video" ? "video" as const : "image" as const,
            url: "",
            sizeBytes: item.file_size_bytes,
          })),
          status: project.status,
          shareCode: project.share_code,
          createdAt: project.created_at,
        })));

        setBookings((bookingsResult.data || []).map((booking) => {
          const venue = Array.isArray(booking.venues) ? booking.venues[0] : booking.venues;
          const screen = Array.isArray(booking.screens) ? booking.screens[0] : booking.screens;
          const project = Array.isArray(booking.surprise_projects)
            ? booking.surprise_projects[0]
            : booking.surprise_projects;
          const payment = Array.isArray(booking.payments) ? booking.payments[0] : booking.payments;
          return {
            id: booking.id,
            bookingReference: booking.booking_reference,
            projectId: booking.project_id,
            projectTitle: project?.title || "Surprise project",
            venueId: booking.venue_id,
            venueName: venue?.name || "Venue",
            screenName: screen?.name || "Screen",
            city: venue?.city || "",
            slotDate: booking.slot_date,
            slotTime: booking.slot_time,
            campaignDurationSeconds: booking.campaign_duration_seconds,
            baseAmountInr: booking.base_amount_inr,
            gstAmountInr: booking.gst_amount_inr,
            totalAmountInr: booking.total_amount_inr,
            status: booking.status,
            paymentStatus: payment?.status || "unpaid",
            isDemoBooking: venue?.is_demo ?? false,
            createdAt: booking.created_at,
          };
        }));
        setErrorMessage(null);
        setLastUpdated(new Date().toISOString());
      } catch (error) {
        if (active) {
          setErrorMessage(error instanceof Error ? error.message : "Unable to load account data.");
        }
      } finally {
        loadingAccountData = false;
        if (active) setReady(true);
      }
    };

    const refreshVisibleDashboard = () => {
      if (document.visibilityState !== "visible") return;
      void loadAccountData();
      router.refresh();
    };

    void loadAccountData();
    const interval = window.setInterval(refreshVisibleDashboard, 60_000);
    document.addEventListener("visibilitychange", refreshVisibleDashboard);
    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshVisibleDashboard);
    };
  }, [accountId, router]);

  const cancelBooking = async (booking: BookingRecord) => {
    setErrorMessage(null);
    if (!window.confirm("Cancel this booking request? Paid bookings require support-assisted review.")) {
      return;
    }

    const { error } = await createClient().rpc("cancel_booking_request", {
      p_booking_id: booking.id,
    });
    if (error) {
      setErrorMessage(`Unable to cancel booking: ${error.message}`);
      return;
    }
    setBookings((current) =>
      current.map((item) => item.id === booking.id ? { ...item, status: "Cancelled" } : item)
    );
  };

  const startPayment = async (booking: BookingRecord) => {
    setErrorMessage(null);
    setPayingBookingId(booking.id);

    try {
      const orderResponse = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: booking.id }),
      });
      const orderData = await orderResponse.json();
      if (!orderResponse.ok) throw new Error(orderData.error || "Unable to start payment.");
      if (!window.Razorpay) throw new Error("Secure checkout did not load. Please try again.");
      let verificationStarted = false;

      const checkout = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "SURPRIZOH",
        description: `Booking ${booking.bookingReference}`,
        order_id: orderData.orderId,
        handler: async (response) => {
          verificationStarted = true;
          try {
            const verificationResponse = await fetch("/api/payments/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(response),
            });
            const verificationData: unknown = await verificationResponse.json();
            if (!verificationResponse.ok) {
              const errorMessage =
                typeof verificationData === "object" &&
                verificationData !== null &&
                "error" in verificationData &&
                typeof verificationData.error === "string"
                  ? verificationData.error
                  : "Payment could not be verified.";
              setErrorMessage(errorMessage);
              return;
            }
            if (!isVerifiedPaymentResult(verificationData)) {
              setErrorMessage("Payment was verified, but the booking status response was invalid.");
              return;
            }
            setBookings((current) =>
              current.map((item) =>
                item.id === booking.id
                  ? {
                      ...item,
                      status: verificationData.bookingStatus,
                      paymentStatus: verificationData.paymentStatus,
                    }
                  : item
              )
            );
            router.refresh();
          } catch (error) {
            setErrorMessage(error instanceof Error ? error.message : "Payment verification failed.");
          } finally {
            setPayingBookingId(null);
          }
        },
        modal: {
          ondismiss: () => {
            if (!verificationStarted) {
              void createClient().rpc("fail_razorpay_order", {
                p_razorpay_order_id: orderData.orderId,
              }).then(({ error }) => {
                if (error) setErrorMessage(`Checkout was closed but the payment state could not be updated: ${error.message}`);
              });
              void createClient().rpc("record_user_activity", {
                p_event_type: "payment_cancelled",
                p_booking_reference: booking.bookingReference,
                p_amount_inr: booking.totalAmountInr,
              }).then(({ error }) => {
                if (error) setErrorMessage(`Checkout closed but activity was not recorded: ${error.message}`);
              });
            }
            setPayingBookingId(null);
          },
        },
      });
      checkout.on("payment.failed", (response) => {
        setErrorMessage(response.error?.description || "Payment failed. No booking confirmation was recorded.");
        void createClient().rpc("fail_razorpay_order", {
          p_razorpay_order_id: orderData.orderId,
        }).then(({ error }) => {
          if (error) setErrorMessage(`Payment failed but its state could not be updated: ${error.message}`);
        });
        setPayingBookingId(null);
      });
      checkout.open();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to start payment.");
      setPayingBookingId(null);
    }
  };

  const downloadReceipt = (booking: BookingRecord) => {
    const content = [
      "SURPRIZOH - BOOKING REQUEST RECEIPT",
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
    <>
    <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-purple-400">
            {role === "venue_partner" ? "Theatre Partner Portal" : "Customer Portal"}
          </span>
          <h1 className="text-3xl font-bold mt-1">My Surprises & Bookings</h1>
          <p className="mt-2 text-xs text-slate-400">
            Database data refreshes every minute while this page is open.
            {lastUpdated ? ` Last checked ${new Date(lastUpdated).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {role === "venue_partner" && (
            <Link
              href="/theatre"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border border-amber-400/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
            >
              Theatre Portal →
            </Link>
          )}
          <Link
            href="/studio"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-purple-600 to-blue-600 text-white"
          >
            <Sparkles className="w-4 h-4 text-amber-300" /> New Surprise
          </Link>
        </div>
      </div>

      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {errorMessage}
        </p>
      )}

      <section id="saved-projects" className="scroll-mt-24 space-y-4">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <Film className="w-5 h-5 text-amber-400" /> Saved Surprise Projects
        </h2>
        {projects.length === 0 ? (
          <div className="glass-card rounded-2xl p-6 text-sm text-slate-400">
            <>
              No saved drafts yet. Visit the{" "}
              <Link href="/studio" className="text-amber-400 underline">
                Surprise Creation Studio
              </Link>{" "}
              to create one.
            </>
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

      <TheatreApplicationForm accountId={accountId} application={application} />

      <section id="booking-history" className="scroll-mt-24 space-y-4">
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
                  <div className="mt-2">
                    <BookingStatusTimeline status={booking.status} />
                  </div>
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
                  {booking.status !== "Rejected" && booking.status !== "Cancelled" && (
                    <>
                      {booking.status === "Payment Pending" && (
                        PAYMENTS_ENABLED ? (
                          <button
                            onClick={() => void startPayment(booking)}
                            disabled={payingBookingId === booking.id}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-50"
                          >
                            {payingBookingId === booking.id ? "Opening checkout…" : "Pay securely"}
                          </button>
                        ) : (
                          <span
                            title="Online Razorpay collection is paused"
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs bg-amber-500/10 border border-amber-400/20 text-amber-200"
                          >
                            Payments paused (slot held)
                          </span>
                        )
                      )}
                      {!["Confirmed", "Scheduled", "Completed"].includes(booking.status) && (
                        <button
                          onClick={() => void cancelBooking(booking)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs bg-rose-500/15 text-rose-300 hover:bg-rose-500/25"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Cancel
                        </button>
                      )}
                    </>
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
    </>
  );
}
