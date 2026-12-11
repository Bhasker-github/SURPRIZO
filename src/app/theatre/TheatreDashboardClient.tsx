"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Lock,
  Search,
  Unlock,
  XCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { BookingStatus, SlotState } from "@/lib/types";
import BookingStatusTimeline from "@/components/BookingStatusTimeline";

export interface TheatreVenueRow {
  id: string;
  name: string;
  city: string;
  area: string;
  isActive: boolean;
  availableSlots: string[];
}

export interface TheatreScreenRow {
  id: string;
  venueId: string;
  name: string;
  dimensions: string;
  basePriceInr: number;
  maxDurationSeconds: number;
}

export interface TheatreBookingRow {
  id: string;
  bookingReference: string;
  venueId: string;
  venueName: string;
  screenId: string;
  screenName: string;
  slotDate: string;
  slotTime: string;
  campaignDurationSeconds: number;
  totalAmountInr: number;
  status: BookingStatus;
  venueDecisionNote: string;
  createdAt: string;
}

export interface TheatreSlotBlockRow {
  id: string;
  venueId: string;
  screenId: string;
  slotDate: string;
  slotTime: string;
  reason: string;
}

interface TheatreDashboardClientProps {
  venues: TheatreVenueRow[];
  screens: TheatreScreenRow[];
  initialBookings: TheatreBookingRow[];
  initialSlotBlocks: TheatreSlotBlockRow[];
  role: string;
}

const PENDING_REVIEW_STATUSES = new Set<BookingStatus>([
  "Submitted",
  "Under Review",
  "Pending Review",
  "Awaiting Venue Confirmation",
]);

export default function TheatreDashboardClient({
  venues,
  screens,
  initialBookings,
  initialSlotBlocks,
  role,
}: TheatreDashboardClientProps) {
  const router = useRouter();
  const [bookings, setBookings] = useState<TheatreBookingRow[]>(initialBookings);
  const [slotBlocks, setSlotBlocks] = useState<TheatreSlotBlockRow[]>(initialSlotBlocks);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>({});
  const [pendingBookingId, setPendingBookingId] = useState<string | null>(null);
  const [pendingSlotKey, setPendingSlotKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const defaultDate = useMemo(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().slice(0, 10);
  }, []);

  const [selectedVenueId, setSelectedVenueId] = useState<string>(venues[0]?.id || "");
  const venueScreens = useMemo(
    () => screens.filter((s) => s.venueId === selectedVenueId),
    [screens, selectedVenueId],
  );
  const [selectedScreenId, setSelectedScreenId] = useState<string>(screens[0]?.id || "");
  const activeScreenId = venueScreens.some((s) => s.id === selectedScreenId)
    ? selectedScreenId
    : venueScreens[0]?.id || "";
  const [calendarDate, setCalendarDate] = useState<string>(defaultDate);
  const [blockReason, setBlockReason] = useState<string>("");

  const activeVenue = venues.find((v) => v.id === selectedVenueId) || venues[0];

  const kpis = useMemo(() => {
    const pendingCount = bookings.filter((b) => PENDING_REVIEW_STATUSES.has(b.status)).length;
    const confirmedCount = bookings.filter((b) =>
      ["Venue Approved", "Payment Pending", "Confirmed", "Scheduled", "Completed"].includes(b.status),
    ).length;
    const indicativeRevenue = bookings
      .filter((b) => !["Rejected", "Cancelled", "Draft"].includes(b.status))
      .reduce((sum, b) => sum + b.totalAmountInr, 0);
    return {
      totalBookings: bookings.length,
      pendingCount,
      confirmedCount,
      blockedCount: slotBlocks.length,
      indicativeRevenue,
    };
  }, [bookings, slotBlocks]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter === "needs_action" && !PENDING_REVIEW_STATUSES.has(b.status)) return false;
      if (statusFilter !== "all" && statusFilter !== "needs_action" && b.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return [b.bookingReference, b.venueName, b.screenName, b.slotDate, b.slotTime, b.status]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [bookings, searchQuery, statusFilter]);

  const getSlotState = (slotTime: string): { state: SlotState; label: string } => {
    const matchingBooking = bookings.find(
      (b) =>
        b.screenId === activeScreenId &&
        b.slotDate === calendarDate &&
        b.slotTime === slotTime &&
        !["Draft", "Rejected", "Cancelled"].includes(b.status),
    );
    if (matchingBooking) {
      const isConfirmed = ["Confirmed", "Scheduled", "Completed", "Venue Approved", "Payment Pending"].includes(
        matchingBooking.status,
      );
      return {
        state: isConfirmed ? "confirmed" : "pending",
        label: `${matchingBooking.bookingReference} (${matchingBooking.status})`,
      };
    }

    const matchingBlock = slotBlocks.find(
      (blk) =>
        blk.screenId === activeScreenId &&
        blk.slotDate === calendarDate &&
        blk.slotTime === slotTime,
    );
    if (matchingBlock) {
      return {
        state: "blocked",
        label: matchingBlock.reason || "Blocked by theatre",
      };
    }

    return { state: "available", label: "Available for booking" };
  };

  const handleBookingDecision = async (bookingId: string, decision: "approve" | "decline") => {
    const note = decisionNotes[bookingId]?.trim() || "";
    if (decision === "decline" && note.length < 3) {
      setFeedback({ type: "error", text: "Please enter a brief decline reason before declining." });
      return;
    }

    setPendingBookingId(bookingId);
    setFeedback(null);
    const { data, error } = await createClient().rpc("theatre_owner_decide_booking", {
      p_booking_id: bookingId,
      p_decision: decision,
      p_note: note || null,
    });

    if (error) {
      setFeedback({ type: "error", text: error.message });
    } else if (data) {
      const nextStatus: BookingStatus = decision === "approve" ? "Venue Approved" : "Rejected";
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? { ...b, status: nextStatus, venueDecisionNote: note }
            : b,
        ),
      );
      setFeedback({
        type: "success",
        text: `Booking ${decision === "approve" ? "approved for slot" : "declined"} successfully.`,
      });
      router.refresh();
    }
    setPendingBookingId(null);
  };

  const handleToggleBlock = async (slotTime: string, shouldBlock: boolean) => {
    if (!activeScreenId) return;
    const key = `${activeScreenId}:${calendarDate}:${slotTime}`;
    setPendingSlotKey(key);
    setFeedback(null);

    const { error } = await createClient().rpc("theatre_owner_toggle_slot_block", {
      p_screen_id: activeScreenId,
      p_slot_date: calendarDate,
      p_slot_time: slotTime,
      p_block: shouldBlock,
      p_reason: shouldBlock ? blockReason.trim() || "Maintenance / Private Show" : null,
    });

    if (error) {
      setFeedback({ type: "error", text: error.message });
    } else {
      if (shouldBlock) {
        setSlotBlocks((prev) => [
          ...prev.filter(
            (blk) =>
              !(blk.screenId === activeScreenId && blk.slotDate === calendarDate && blk.slotTime === slotTime),
          ),
          {
            id: key,
            venueId: selectedVenueId,
            screenId: activeScreenId,
            slotDate: calendarDate,
            slotTime,
            reason: blockReason.trim() || "Maintenance / Private Show",
          },
        ]);
      } else {
        setSlotBlocks((prev) =>
          prev.filter(
            (blk) =>
              !(blk.screenId === activeScreenId && blk.slotDate === calendarDate && blk.slotTime === slotTime),
          ),
        );
      }
      setFeedback({
        type: "success",
        text: shouldBlock ? `Blocked slot ${slotTime} on ${calendarDate}.` : `Unblocked slot ${slotTime}.`,
      });
      router.refresh();
    }
    setPendingSlotKey(null);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <header className="glass-card rounded-3xl border border-amber-400/20 bg-gradient-to-br from-slate-900 via-slate-950 to-amber-950/30 p-6 sm:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">
              <Building2 className="h-4 w-4" />
              Theatre Partner Portal ({role.replace("_", " ")})
            </div>
            <h1 className="mt-2 text-3xl font-bold text-white sm:text-4xl">
              Screen Slots & Booking Approvals
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-300">
              Review customer booking requests, prevent overlapping schedules, and manage available or blocked screen slots. Online Razorpay collection is currently paused; approved slots advance cleanly for admin scheduling.
            </p>
          </div>
          <div className="rounded-xl border border-amber-400/20 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            Payments paused: Razorpay collection is disabled while slot workflow is active.
          </div>
        </div>
      </header>

      {feedback && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`rounded-2xl border px-4 py-3 text-sm ${
            feedback.type === "error"
              ? "border-rose-400/30 bg-rose-500/10 text-rose-200"
              : "border-emerald-400/30 bg-emerald-500/10 text-emerald-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {venues.length === 0 ? (
        <div className="glass-card rounded-2xl p-8 text-center">
          <Building2 className="mx-auto h-10 w-10 text-slate-500" />
          <h2 className="mt-3 text-lg font-semibold text-white">No active theatre venues linked yet</h2>
          <p className="mt-1 text-sm text-slate-400">
            Once your theatre partner application is approved by an administrator, your screens and booking calendar will appear here.
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { label: "Total Requests", value: kpis.totalBookings, tone: "text-white" },
              { label: "Needs Approval", value: kpis.pendingCount, tone: "text-amber-300" },
              { label: "Approved / Confirmed", value: kpis.confirmedCount, tone: "text-emerald-300" },
              { label: "Blocked Slots", value: kpis.blockedCount, tone: "text-rose-300" },
              {
                label: "Indicative Value",
                value: `₹${kpis.indicativeRevenue.toLocaleString("en-IN")}`,
                tone: "text-blue-300",
              },
            ].map((item) => (
              <div key={item.label} className="glass-card rounded-2xl border border-white/10 p-5">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{item.label}</p>
                <p className={`mt-2 text-2xl font-bold ${item.tone}`}>{item.value}</p>
              </div>
            ))}
          </div>

          <section id="slot-calendar" className="glass-card rounded-2xl border border-white/10 p-6 space-y-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-amber-300" />
                <div>
                  <h2 className="text-lg font-semibold text-white">Booking Slot Calendar</h2>
                  <p className="text-xs text-slate-400">
                    View available, pending, confirmed, and blocked slots for any screen and date.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-emerald-200">
                  Available
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-1 text-amber-200">
                  Pending
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/15 px-2.5 py-1 text-blue-200">
                  Confirmed
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-2.5 py-1 text-rose-200">
                  Blocked
                </span>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="text-xs text-slate-300">
                Venue
                <select
                  value={selectedVenueId}
                  onChange={(e) => setSelectedVenueId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  {venues.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.city})
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs text-slate-300">
                Screen
                <select
                  value={activeScreenId}
                  onChange={(e) => setSelectedScreenId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  {venueScreens.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (₹{s.basePriceInr.toLocaleString("en-IN")})
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs text-slate-300">
                Date
                <input
                  type="date"
                  value={calendarDate}
                  onChange={(e) => setCalendarDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="text-xs text-slate-300">
                Block reason (optional)
                <input
                  type="text"
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  placeholder="Maintenance / Private show"
                  className="mt-1 w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500"
                />
              </label>
            </div>

            {!activeScreenId ? (
              <p className="text-sm text-slate-400">No active screens found for this venue.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {(activeVenue?.availableSlots || []).map((slotTime) => {
                  const info = getSlotState(slotTime);
                  const key = `${activeScreenId}:${calendarDate}:${slotTime}`;
                  const isBusy = pendingSlotKey === key;

                  const toneClasses: Record<SlotState, string> = {
                    available: "border-emerald-400/25 bg-emerald-500/5",
                    pending: "border-amber-400/30 bg-amber-500/10",
                    confirmed: "border-blue-400/30 bg-blue-500/10",
                    blocked: "border-rose-400/30 bg-rose-500/10",
                  };

                  return (
                    <div key={slotTime} className={`rounded-2xl border p-4 space-y-3 ${toneClasses[info.state]}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                          <Clock className="h-4 w-4 text-slate-300" />
                          {slotTime}
                        </div>
                        <span className="rounded-full bg-black/30 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-200">
                          {info.state}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300">{info.label}</p>
                      {info.state === "available" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleBlock(slotTime, true)}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 disabled:opacity-50"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          {isBusy ? "Blocking…" : "Block Slot"}
                        </button>
                      )}
                      {info.state === "blocked" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleBlock(slotTime, false)}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50"
                        >
                          <Unlock className="h-3.5 w-3.5" />
                          {isBusy ? "Unblocking…" : "Unblock Slot"}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section id="booking-requests" className="glass-card rounded-2xl border border-white/10 p-6 space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-lg font-semibold text-white">
                Booking Requests ({filteredBookings.length} of {bookings.length})
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search ref, screen, date…"
                    aria-label="Search theatre bookings"
                    className="rounded-xl border border-white/10 bg-slate-950/70 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 outline-none focus:border-amber-400/60"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filter theatre bookings by status"
                  className="rounded-xl border border-white/10 bg-slate-950/70 px-3 py-1.5 text-xs text-slate-200"
                >
                  <option value="all">All requests</option>
                  <option value="needs_action">Needs approval</option>
                  <option value="Venue Approved">Venue Approved</option>
                  <option value="Payment Pending">Payment Pending</option>
                  <option value="Confirmed">Confirmed</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>
            </div>

            {filteredBookings.length === 0 ? (
              <p className="text-sm text-slate-400">No matching booking requests found.</p>
            ) : (
              <div className="space-y-4">
                {filteredBookings.map((booking) => {
                  const needsAction = PENDING_REVIEW_STATUSES.has(booking.status);
                  const isBusy = pendingBookingId === booking.id;
                  return (
                    <article
                      key={booking.id}
                      className="rounded-2xl border border-white/10 bg-black/20 p-5 space-y-4"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-amber-300">
                              {booking.bookingReference}
                            </span>
                            <span className="text-xs text-slate-400">·</span>
                            <span className="text-sm font-semibold text-white">
                              {booking.venueName} — {booking.screenName}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-300">
                            {booking.slotDate} · {booking.slotTime} · {booking.campaignDurationSeconds}s · ₹
                            {booking.totalAmountInr.toLocaleString("en-IN")}
                          </p>
                        </div>
                        <span className="self-start rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200">
                          {booking.status}
                        </span>
                      </div>

                      <BookingStatusTimeline status={booking.status} />

                      {booking.venueDecisionNote && (
                        <p className="rounded-xl bg-white/5 px-3 py-2 text-xs text-slate-300">
                          Decision note: {booking.venueDecisionNote}
                        </p>
                      )}

                      {needsAction && (
                        <div className="flex flex-col gap-3 border-t border-white/10 pt-3 sm:flex-row sm:items-center">
                          <input
                            type="text"
                            value={decisionNotes[booking.id] || ""}
                            onChange={(e) =>
                              setDecisionNotes((prev) => ({ ...prev, [booking.id]: e.target.value }))
                            }
                            placeholder="Approval note or required decline reason…"
                            className="flex-1 rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500"
                          />
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleBookingDecision(booking.id, "approve")}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {isBusy ? "Saving…" : "Approve Slot"}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleBookingDecision(booking.id, "decline")}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/20 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/30 disabled:opacity-50"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Decline
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
