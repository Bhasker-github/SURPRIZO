export type BookingStatus =
  | "Draft"
  | "Submitted"
  | "Under Review"
  | "Pending Review"
  | "Awaiting Venue Confirmation"
  | "Venue Approved"
  | "Payment Pending"
  | "Confirmed"
  | "Scheduled"
  | "Completed"
  | "Rejected"
  | "Cancelled";

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  category: "booking" | "approval" | "slot" | "system";
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export type SlotState = "available" | "pending" | "confirmed" | "blocked";

export type VenueCategory = "cinema" | "mall" | "billboard" | "event_screen";

export interface SurpriseCategory {
  slug: string;
  name: string;
  description: string;
  imageUrl: string;
  tag: string;
}

export interface PresentationTemplate {
  slug: string;
  name: string;
  description: string;
  accentGradient: string;
  badgeColor: string;
  animationStyle: string;
  accentColor?: string;
}

export interface ScreenInfo {
  id: string;
  venueId: string;
  name: string;
  dimensions: string;
  aspectRatio: string;
  supportedFormats: string[];
  maxDurationSeconds: number;
  basePriceInr: number;
  seatCapacity?: number;
}

export interface Venue {
  id: string;
  slug: string;
  name: string;
  category: VenueCategory;
  city: string;
  area: string;
  address: string;
  description: string;
  imageUrl: string;
  isDemo: boolean;
  rating: number;
  screens: ScreenInfo[];
  availableSlots: string[];
}

export interface UploadedMediaItem {
  id: string;
  name: string;
  type: "image" | "video";
  url: string;
  sizeBytes: number;
  durationSeconds?: number;
  file?: File;
}

export interface SurpriseProject {
  id: string;
  categorySlug: string;
  templateSlug: string;
  title: string;
  receiverName: string;
  senderName: string;
  personalMessage: string;
  customText: string;
  musicTrack: string;
  media: UploadedMediaItem[];
  status: "draft" | "ready" | "submitted";
  shareCode: string;
  createdAt: string;
}

export interface BookingRecord {
  id: string;
  bookingReference: string;
  projectId: string;
  projectTitle: string;
  venueId: string;
  venueName: string;
  screenName: string;
  city: string;
  slotDate: string;
  slotTime: string;
  campaignDurationSeconds: number;
  baseAmountInr: number;
  gstAmountInr: number;
  totalAmountInr: number;
  status: BookingStatus;
  paymentStatus: "unpaid" | "created" | "authorized" | "captured" | "failed" | "refunded";
  isDemoBooking: boolean;
  createdAt: string;
}
