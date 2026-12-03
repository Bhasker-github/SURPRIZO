import AdminConsole, {
  AdminAccount,
  AdminBooking,
  AdminPayment,
  AdminProject,
  AdminVenue,
} from "./AdminConsole";
import { requireAccountRole } from "@/lib/auth/roles";

export default async function AdminDashboardPage() {
  const { supabase, profile } = await requireAccountRole(["admin"]);
  const [accountsResult, bookingsResult, paymentsResult, projectsResult, venuesResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, email, full_name, phone, city, role, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("bookings")
      .select("id, booking_reference, user_id, venue_id, status, total_amount_inr, created_at, slot_date, slot_time")
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("payments")
      .select("id, user_id, booking_id, status, refund_status, amount_inr, created_at")
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("surprise_projects")
      .select("id, user_id, title, receiver_name, status, created_at")
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("venues")
      .select("id, name, city, category, is_active, is_demo")
      .order("name", { ascending: true })
      .limit(500),
  ]);

  if (accountsResult.error) {
    throw new Error(`Unable to load account list: ${accountsResult.error.message}`);
  }
  if (bookingsResult.error) {
    throw new Error(`Unable to load bookings: ${bookingsResult.error.message}`);
  }
  if (paymentsResult.error) {
    throw new Error(`Unable to load payment records: ${paymentsResult.error.message}`);
  }
  if (projectsResult.error) {
    throw new Error(`Unable to load surprise projects: ${projectsResult.error.message}`);
  }
  if (venuesResult.error) {
    throw new Error(`Unable to load venues: ${venuesResult.error.message}`);
  }

  const accounts: AdminAccount[] = (accountsResult.data || []).map((account) => ({
    id: account.id,
    email: account.email || "",
    fullName: account.full_name || "",
    phone: account.phone || "",
    city: account.city || "",
    role: account.role,
    createdAt: account.created_at,
  }));
  const bookings: AdminBooking[] = (bookingsResult.data || []).map((booking) => ({
    id: booking.id,
    bookingReference: booking.booking_reference,
    userId: booking.user_id,
    status: booking.status,
    totalAmountInr: booking.total_amount_inr,
    createdAt: booking.created_at,
    slotDate: booking.slot_date,
    slotTime: booking.slot_time,
    isDemoVenue: Boolean(venuesResult.data?.find((venue) => venue.id === booking.venue_id)?.is_demo),
  }));
  const payments: AdminPayment[] = (paymentsResult.data || []).map((payment) => ({
    id: payment.id,
    userId: payment.user_id,
    bookingId: payment.booking_id,
    status: payment.status,
    refundStatus: payment.refund_status || "none",
    amountInr: payment.amount_inr,
    createdAt: payment.created_at,
  }));
  const projects: AdminProject[] = (projectsResult.data || []).map((project) => ({
    id: project.id,
    userId: project.user_id,
    title: project.title,
    receiverName: project.receiver_name,
    status: project.status,
    createdAt: project.created_at,
  }));
  const venues: AdminVenue[] = (venuesResult.data || []).map((venue) => ({
    id: venue.id,
    name: venue.name,
    city: venue.city,
    category: venue.category,
    isActive: venue.is_active,
    isDemo: venue.is_demo,
  }));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div>
        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
          Administrator
        </span>
        <h1 className="text-3xl font-bold mt-1">SURPRIZO Admin Console</h1>
        <p className="mt-2 text-sm text-slate-400">
          Manage account access and review platform booking and payment records.
        </p>
      </div>
      <AdminConsole
        accounts={accounts}
        bookings={bookings}
        payments={payments}
        projects={projects}
        venues={venues}
        currentAdminId={profile.id}
      />
    </div>
  );
}
