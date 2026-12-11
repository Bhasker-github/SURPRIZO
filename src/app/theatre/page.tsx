import TheatreDashboardClient, {
  type TheatreBookingRow,
  type TheatreScreenRow,
  type TheatreSlotBlockRow,
  type TheatreVenueRow,
} from "./TheatreDashboardClient";
import { requireAccountRole } from "@/lib/auth/roles";

export default async function TheatreOwnerPortalPage() {
  const { supabase, profile } = await requireAccountRole(["venue_partner", "admin"]);

  const venuesQuery = supabase
    .from("venues")
    .select("id, name, city, area, is_active, is_demo, available_slots")
    .order("name", { ascending: true });

  const { data: venuesData, error: venuesError } =
    profile.role === "admin"
      ? await venuesQuery.eq("is_demo", false)
      : await venuesQuery.eq("owner_user_id", profile.id);

  if (venuesError) {
    throw new Error(`Unable to load theatre venues: ${venuesError.message}`);
  }

  const venues: TheatreVenueRow[] = (venuesData || []).map((v) => ({
    id: v.id,
    name: v.name,
    city: v.city,
    area: v.area,
    isActive: Boolean(v.is_active),
    availableSlots: Array.isArray(v.available_slots) && v.available_slots.length > 0
      ? v.available_slots
      : ["11:30 AM Interval", "02:30 PM Matinee", "06:30 PM Prime", "09:45 PM Night"],
  }));

  const venueIds = venues.map((v) => v.id);

  let screens: TheatreScreenRow[] = [];
  let bookings: TheatreBookingRow[] = [];
  let slotBlocks: TheatreSlotBlockRow[] = [];

  if (venueIds.length > 0) {
    const [screensRes, bookingsRes, blocksRes] = await Promise.all([
      supabase
        .from("screens")
        .select("id, venue_id, name, dimensions, base_price_inr, max_duration_seconds")
        .in("venue_id", venueIds)
        .eq("is_active", true),
      supabase
        .from("bookings")
        .select("id, booking_reference, venue_id, screen_id, slot_date, slot_time, campaign_duration_seconds, total_amount_inr, status, venue_decision_note, created_at")
        .in("venue_id", venueIds)
        .order("slot_date", { ascending: true })
        .limit(300),
      supabase
        .from("screen_slot_blocks")
        .select("id, venue_id, screen_id, slot_date, slot_time, reason")
        .in("venue_id", venueIds)
        .order("slot_date", { ascending: true })
        .limit(300),
    ]);

    if (screensRes.error) throw new Error(`Unable to load screens: ${screensRes.error.message}`);
    if (bookingsRes.error) throw new Error(`Unable to load venue bookings: ${bookingsRes.error.message}`);

    screens = (screensRes.data || []).map((s) => ({
      id: s.id,
      venueId: s.venue_id,
      name: s.name,
      dimensions: s.dimensions,
      basePriceInr: s.base_price_inr,
      maxDurationSeconds: s.max_duration_seconds,
    }));

    const screenNameById = new Map(screens.map((s) => [s.id, s.name]));
    const venueNameById = new Map(venues.map((v) => [v.id, v.name]));

    bookings = (bookingsRes.data || []).map((b) => ({
      id: b.id,
      bookingReference: b.booking_reference,
      venueId: b.venue_id,
      venueName: venueNameById.get(b.venue_id) || "Venue",
      screenId: b.screen_id,
      screenName: screenNameById.get(b.screen_id) || "Screen",
      slotDate: b.slot_date,
      slotTime: b.slot_time,
      campaignDurationSeconds: b.campaign_duration_seconds,
      totalAmountInr: b.total_amount_inr,
      status: b.status,
      venueDecisionNote: b.venue_decision_note || "",
      createdAt: b.created_at,
    }));

    if (!blocksRes.error && blocksRes.data) {
      slotBlocks = blocksRes.data.map((blk) => ({
        id: blk.id,
        venueId: blk.venue_id,
        screenId: blk.screen_id,
        slotDate: blk.slot_date,
        slotTime: blk.slot_time,
        reason: blk.reason || "",
      }));
    }
  }

  return (
    <TheatreDashboardClient
      venues={venues}
      screens={screens}
      initialBookings={bookings}
      initialSlotBlocks={slotBlocks}
      role={profile.role}
    />
  );
}
