import AdminConsole, {
  AdminAccount,
  AdminApplicationAuditRow,
  AdminBooking,
  AdminPayment,
  AdminProject,
  AdminVenue,
  AdminVenueApplication,
} from "./AdminConsole";
import DashboardRefreshControl from "@/components/DashboardRefreshControl";
import { requireAccountRole } from "@/lib/auth/roles";

export default async function AdminDashboardPage() {
  const { supabase, profile } = await requireAccountRole(["admin"]);
  const [accountsResult, bookingsResult, paymentsResult, projectsResult, venuesResult, applicationsResult, applicationAuditResult] = await Promise.all([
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
    supabase
      .from("venue_partner_applications")
      .select("id, user_id, business_name, legal_name, gstin, venue_name, address_line, area, city, state, postal_code, owner_name, owner_email, owner_phone, screen_details, document_paths, status, review_note, created_at")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("venue_partner_application_audit")
      .select("id, application_id, venue_name, business_name, decision, review_note, reviewer_id, reviewer_email, reviewer_name, reviewed_at")
      .order("reviewed_at", { ascending: false })
      .limit(200),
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
  if (applicationsResult.error) {
    throw new Error(`Unable to load theatre applications: ${applicationsResult.error.message}`);
  }
  if (applicationAuditResult.error) {
    throw new Error(`Unable to load theatre application audit history: ${applicationAuditResult.error.message}`);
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
  const venueById = new Map((venuesResult.data || []).map((venue) => [venue.id, venue]));
  const bookings: AdminBooking[] = (bookingsResult.data || []).map((booking) => ({
    id: booking.id,
    bookingReference: booking.booking_reference,
    userId: booking.user_id,
    status: booking.status,
    totalAmountInr: booking.total_amount_inr,
    createdAt: booking.created_at,
    slotDate: booking.slot_date,
    slotTime: booking.slot_time,
    isDemoVenue: venueById.get(booking.venue_id)?.is_demo ?? false,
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
  const applicationRows = applicationsResult.data || [];
  const allDocumentPaths = [...new Set(applicationRows.flatMap((application) => application.document_paths))];
  const signedDocuments = allDocumentPaths.length > 0
    ? await supabase.storage.from("venue-application-documents").createSignedUrls(allDocumentPaths, 60 * 60)
    : { data: [], error: null };
  if (signedDocuments.error) {
    throw new Error(`Unable to create private proof-document links: ${signedDocuments.error.message}`);
  }
  const signedDocumentRows = signedDocuments.data || [];
  if (signedDocumentRows.length !== allDocumentPaths.length) {
    throw new Error("Unable to create one or more private proof-document links.");
  }
  const signedUrlByPath = new Map<string, string>();
  for (const document of signedDocumentRows) {
    if (!document.path || !document.signedUrl) {
      throw new Error("Unable to create one or more private proof-document links.");
    }
    signedUrlByPath.set(document.path, document.signedUrl);
  }
  const applications: AdminVenueApplication[] = applicationRows.map((application) => ({
    id: application.id,
    userId: application.user_id,
    businessName: application.business_name,
    legalName: application.legal_name,
    gstin: application.gstin || "",
    venueName: application.venue_name,
    address: [application.address_line, application.area, application.city, application.state, application.postal_code]
      .filter(Boolean)
      .join(", "),
    ownerName: application.owner_name,
    ownerEmail: application.owner_email,
    ownerPhone: application.owner_phone,
    screenDetails: Array.isArray(application.screen_details) ? application.screen_details : [],
    documentLinks: application.document_paths.flatMap((path: string) => {
      const url = signedUrlByPath.get(path);
      return url
        ? [{ name: path.split("/").pop() || "Proof document", url }]
        : [];
    }),
    status: application.status,
    reviewNote: application.review_note || "",
    createdAt: application.created_at,
  }));
  const applicationAudit: AdminApplicationAuditRow[] = (applicationAuditResult.data || []).map((review) => ({
    id: review.id,
    applicationId: review.application_id,
    venueName: review.venue_name,
    businessName: review.business_name,
    decision: review.decision,
    reviewNote: review.review_note || "",
    reviewerId: review.reviewer_id,
    reviewerEmail: review.reviewer_email || "",
    reviewerName: review.reviewer_name || "",
    reviewedAt: review.reviewed_at,
  }));
  const pendingApplicationCount = applications.filter(
    (application) => application.status === "pending_review",
  ).length;

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <header className="glass-card rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900/90 via-slate-950/80 to-amber-950/30 p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
              Administrator
            </span>
            <h1 className="mt-2 text-3xl font-bold text-white sm:text-4xl">Operations dashboard</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-300">
              Review theatre partners, manage access, and monitor platform activity from one place.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <DashboardRefreshControl />
            <a
              href="#theatre-applications"
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-300"
            >
              Review applications
              <span className="rounded-full bg-slate-950/15 px-2 py-0.5 text-xs">
                {pendingApplicationCount}
              </span>
            </a>
            <a
              href="#account-access"
              className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              Manage accounts
            </a>
          </div>
        </div>
      </header>
      <AdminConsole
        accounts={accounts}
        bookings={bookings}
        payments={payments}
        projects={projects}
        venues={venues}
        applications={applications}
        applicationAudit={applicationAudit}
        currentAdminId={profile.id}
      />
    </div>
  );
}
