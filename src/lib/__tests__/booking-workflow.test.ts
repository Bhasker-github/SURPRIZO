import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getTimelineStepIndex, TIMELINE_STEPS } from "../booking-timeline.ts";
import type { BookingStatus } from "../types.ts";

function isSlotAvailable(
  existingBookings: Array<{ screenId: string; slotDate: string; slotTime: string; status: BookingStatus }>,
  blockedSlots: Array<{ screenId: string; slotDate: string; slotTime: string }>,
  screenId: string,
  slotDate: string,
  slotTime: string,
): boolean {
  const hasBlocked = blockedSlots.some(
    (b) => b.screenId === screenId && b.slotDate === slotDate && b.slotTime === slotTime,
  );
  if (hasBlocked) return false;

  const hasActiveBooking = existingBookings.some(
    (b) =>
      b.screenId === screenId &&
      b.slotDate === slotDate &&
      b.slotTime === slotTime &&
      !["Draft", "Rejected", "Cancelled"].includes(b.status),
  );
  return !hasActiveBooking;
}

describe("Booking status timeline", () => {
  it("maps the full booking lifecycle in order", () => {
    assert.deepEqual([...TIMELINE_STEPS], [
      "Submitted",
      "Under Review",
      "Venue Approved",
      "Payment Pending",
      "Confirmed",
      "Completed",
    ]);
    assert.equal(getTimelineStepIndex("Submitted"), 0);
    assert.equal(getTimelineStepIndex("Under Review"), 1);
    assert.equal(getTimelineStepIndex("Venue Approved"), 2);
    assert.equal(getTimelineStepIndex("Payment Pending"), 3);
    assert.equal(getTimelineStepIndex("Confirmed"), 4);
    assert.equal(getTimelineStepIndex("Completed"), 5);
  });

  it("treats Rejected and Cancelled as terminal non-timeline states", () => {
    assert.equal(getTimelineStepIndex("Rejected"), -1);
    assert.equal(getTimelineStepIndex("Cancelled"), -1);
  });
});

describe("Slot overlap and block prevention", () => {
  it("prevents booking when an active booking or block exists on the same screen, date, and slot", () => {
    const bookings: Array<{ screenId: string; slotDate: string; slotTime: string; status: BookingStatus }> = [
      { screenId: "scr-1", slotDate: "2026-12-20", slotTime: "06:30 PM Prime", status: "Venue Approved" },
      { screenId: "scr-1", slotDate: "2026-12-20", slotTime: "09:45 PM Night", status: "Rejected" },
    ];
    const blocks = [{ screenId: "scr-1", slotDate: "2026-12-20", slotTime: "11:30 AM Interval" }];

    assert.equal(isSlotAvailable(bookings, blocks, "scr-1", "2026-12-20", "06:30 PM Prime"), false);
    assert.equal(isSlotAvailable(bookings, blocks, "scr-1", "2026-12-20", "11:30 AM Interval"), false);
    assert.equal(isSlotAvailable(bookings, blocks, "scr-1", "2026-12-20", "09:45 PM Night"), true);
    assert.equal(isSlotAvailable(bookings, blocks, "scr-1", "2026-12-20", "02:30 PM Matinee"), true);
  });
});
