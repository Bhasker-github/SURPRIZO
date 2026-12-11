import type { BookingStatus } from "./types.ts";

export const TIMELINE_STEPS = [
  "Submitted",
  "Under Review",
  "Venue Approved",
  "Payment Pending",
  "Confirmed",
  "Completed",
] as const;

export function getTimelineStepIndex(status: BookingStatus): number {
  switch (status) {
    case "Draft":
    case "Submitted":
      return 0;
    case "Under Review":
    case "Pending Review":
    case "Awaiting Venue Confirmation":
      return 1;
    case "Venue Approved":
      return 2;
    case "Payment Pending":
      return 3;
    case "Confirmed":
    case "Scheduled":
      return 4;
    case "Completed":
      return 5;
    case "Rejected":
    case "Cancelled":
      return -1;
  }
}
