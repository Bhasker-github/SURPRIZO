"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Download, FileText, Search, ShieldCheck, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export interface AdminAccount {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  city: string;
  role: string;
  createdAt: string;
}

export interface AdminBooking {
  id: string;
  bookingReference: string;
  userId: string;
  status: string;
  totalAmountInr: number;
  createdAt: string;
  slotDate: string;
  slotTime: string;
  isDemoVenue: boolean;
}

export interface AdminPayment {
  id: string;
  userId: string;
  bookingId: string;
  status: string;
  refundStatus: string;
  amountInr: number;
  createdAt: string;
}

export interface AdminProject {
  id: string;
  userId: string;
  title: string;
  receiverName: string;
  status: string;
  createdAt: string;
}

export interface AdminVenue {
  id: string;
  name: string;
  city: string;
  category: string;
  isActive: boolean;
  isDemo: boolean;
}

export interface AdminVenueApplication {
  id: string;
  userId: string;
  businessName: string;
  legalName: string;
  gstin: string;
  venueName: string;
  address: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  screenDetails: Array<{
    name?: string;
    dimensions?: string;
    capacity?: string | number;
    formats?: string[];
    price?: string | number;
  }>;
  documentLinks: Array<{ name: string; url: string }>;
  status: string;
  reviewNote: string;
  createdAt: string;
}

export interface AdminApplicationAuditRow {
  id: string;
  applicationId: string;
  venueName: string;
  businessName: string;
  decision: "approved" | "rejected";
  reviewNote: string;
  reviewerId: string | null;
  reviewerEmail: string;
  reviewerName: string;
  reviewedAt: string;
}

interface AdminConsoleProps {
  accounts: AdminAccount[];
  bookings: AdminBooking[];
  payments: AdminPayment[];
  projects: AdminProject[];
  venues: AdminVenue[];
  applications: AdminVenueApplication[];
  applicationAudit: AdminApplicationAuditRow[];
  currentAdminId: string;
}

const ROLES = ["customer", "network", "admin"] as const;

export default function AdminConsole({
  accounts,
  bookings,
  payments,
  projects,
  venues,
  applications,
  applicationAudit,
  currentAdminId,
}: AdminConsoleProps) {
  const router = useRouter();
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [pendingBookingId, setPendingBookingId] = useState<string | null>(null);
  const [pendingApplicationId, setPendingApplicationId] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [previewDoc, setPreviewDoc] = useState<{ name: string; url: string } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [appStatusFilter, setAppStatusFilter] = useState<"all" | "pending_review" | "approved" | "rejected">("all");
  const [bookingStatusFilter, setBookingStatusFilter] = useState<string>("all");
  const accountEmailById = new Map(accounts.map((account) => [account.id, account.email]));
  const pendingApplications = applications.filter((application) => application.status === "pending_review").length;
  const activePartnerVenues = venues.filter((venue) => venue.isActive && !venue.isDemo).length;
  const bookingsNeedingAttention = bookings.filter((booking) =>
    ["Pending Review", "Awaiting Venue Confirmation"].includes(booking.status),
  ).length;
  const capturedRevenueInr = payments
    .filter((payment) => payment.status === "captured")
    .reduce((sum, payment) => sum + payment.amountInr, 0);
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredApplications = applications.filter((application) => {
    if (appStatusFilter !== "all" && application.status !== appStatusFilter) return false;
    if (!normalizedQuery) return true;
    return [application.venueName, application.businessName, application.ownerEmail, application.address]
      .join(" ")
      .toLowerCase()
      .includes(normalizedQuery);
  });
  const filteredAccounts = normalizedQuery
    ? accounts.filter((account) =>
        [account.fullName, account.email, account.city, account.role].join(" ").toLowerCase().includes(normalizedQuery),
      )
    : accounts;
  const filteredBookings = bookings.filter((booking) => {
    if (bookingStatusFilter !== "all" && booking.status !== bookingStatusFilter) return false;
    if (!normalizedQuery) return true;
    const customerEmail = accountEmailById.get(booking.userId) || "";
    return [booking.bookingReference, customerEmail, booking.slotDate, booking.status]
      .join(" ")
      .toLowerCase()
      .includes(normalizedQuery);
  });

  const exportBookingsCsv = () => {
    const header = ["Reference", "Customer", "Slot Date", "Slot Time", "Amount INR", "Status"];
    const rows = filteredBookings.map((b) => [
      b.bookingReference,
      accountEmailById.get(b.userId) || "",
      b.slotDate,
      b.slotTime,
      String(b.totalAmountInr),
      b.status,
    ]);
    const csv = [header, ...rows]
      .map((cols) => cols.map((c) => `"${c.replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `surprizo-bookings-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const updateRole = async (userId: string, role: string) => {
    setPendingUserId(userId);
    setMessage(null);

    const { error } = await createClient().rpc("admin_set_user_role", {
      p_user_id: userId,
      p_role: role,
    });

    if (error) {
      setMessage(`Role update failed: ${error.message}`);
    } else {
      setMessage("Account role updated.");
      router.refresh();
    }

    setPendingUserId(null);
  };

  const updateBookingStatus = async (bookingId: string, status: string) => {
    setPendingBookingId(bookingId);
    setMessage(null);
    const { error } = await createClient().rpc("admin_set_booking_status", {
      p_booking_id: bookingId,
      p_status: status,
    });
    if (error) {
      setMessage(`Booking update failed: ${error.message}`);
    } else {
      setMessage("Booking status updated.");
      router.refresh();
    }
    setPendingBookingId(null);
  };

  const reviewApplication = async (applicationId: string, decision: "approved" | "rejected") => {
    if (decision === "rejected" && !reviewNotes[applicationId]?.trim()) {
      setMessage("Add a short reason before rejecting an application.");
      return;
    }
    if (!window.confirm(`${decision === "approved" ? "Approve" : "Reject"} this theatre application?`)) return;

    setPendingApplicationId(applicationId);
    setMessage(null);
    const { error } = await createClient().rpc("review_venue_partner_application", {
      p_application_id: applicationId,
      p_decision: decision,
      p_review_note: reviewNotes[applicationId]?.trim() || null,
    });
    if (error) {
      setMessage(`Application review failed: ${error.message}`);
    } else {
      setMessage(`Theatre application ${decision}.`);
      router.refresh();
    }
    setPendingApplicationId(null);
  };

  const accountEmail = (userId: string) =>
    accountEmailById.get(userId) || "Account unavailable";

  return (
    <div className="space-y-8">
      {message && (
        <p
          role="status"
          className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-200"
        >
          {message}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Platform accounts",
            value: accounts.length,
            detail: "Registered profiles",
            href: "#account-access",
            color: "text-blue-200",
          },
          {
            label: "Applications to review",
            value: pendingApplications,
            detail: `${applications.length} applications loaded`,
            href: "#theatre-applications",
            color: "text-amber-200",
          },
          {
            label: "Live partner venues",
            value: activePartnerVenues,
            detail: "Active, non-demo listings",
            href: "#venues",
            color: "text-emerald-200",
          },
          {
            label: "Bookings needing attention",
            value: bookingsNeedingAttention,
            detail: "Pending review or venue confirmation",
            href: "#booking-records",
            color: "text-purple-200",
          },
        ].map((item) => (
          <a
            key={item.label}
            href={item.href}
            className="glass-card group rounded-2xl border border-white/10 p-5 transition hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-medium text-slate-300">{item.label}</p>
              <span className={`text-xs font-semibold ${item.color}`}>View →</span>
            </div>
            <p className="mt-4 text-3xl font-bold text-white">{item.value.toLocaleString("en-IN")}</p>
            <p className="mt-1 text-xs text-slate-500">{item.detail}</p>
          </a>
        ))}
      </div>

      <div className="glass-card flex flex-col gap-3 rounded-2xl border border-white/10 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search applications, accounts, emails, or cities…"
            aria-label="Search admin console"
            className="w-full rounded-xl border border-white/10 bg-slate-950/70 py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-amber-400/60"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 font-semibold text-emerald-200">
            Captured Revenue: ₹{capturedRevenueInr.toLocaleString("en-IN")}
          </span>
          {(["all", "pending_review", "approved", "rejected"] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setAppStatusFilter(status)}
              className={`rounded-xl px-3 py-2 font-medium capitalize transition ${
                appStatusFilter === status
                  ? "bg-amber-400 text-slate-950"
                  : "border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              {status.replace("_", " ")}
            </button>
          ))}
        </div>
      </div>

      <section id="theatre-applications" className="glass-card scroll-mt-24 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Building2 className="h-5 w-5 text-amber-300" />
          <h2 className="text-lg font-semibold">
            Theatre applications ({filteredApplications.length}
            {filteredApplications.length !== applications.length ? ` of ${applications.length}` : ""})
          </h2>
        </div>
        {filteredApplications.length === 0 ? (
          <p className="text-sm text-slate-400">No matching theatre applications.</p>
        ) : (
          <div className="space-y-4">
            {filteredApplications.map((application) => (
              <article key={application.id} className="rounded-xl border border-white/10 bg-black/20 p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-white">{application.venueName}</h3>
                    <p className="mt-1 text-xs text-slate-400">
                      {application.businessName} · Submitted {new Date(application.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    application.status === "approved"
                      ? "bg-emerald-500/15 text-emerald-200"
                      : application.status === "rejected"
                        ? "bg-rose-500/15 text-rose-200"
                        : "bg-amber-500/15 text-amber-200"
                  }`}>
                    {application.status.replace("_", " ")}
                  </span>
                </div>
                <div className="grid gap-3 text-xs text-slate-300 sm:grid-cols-2">
                  <p><span className="text-slate-500">Legal entity:</span> {application.legalName}{application.gstin ? ` · GSTIN ${application.gstin}` : ""}</p>
                  <p><span className="text-slate-500">Address:</span> {application.address}</p>
                  <p><span className="text-slate-500">Owner:</span> {application.ownerName} · {application.ownerEmail} · {application.ownerPhone}</p>
                  <p><span className="text-slate-500">Account:</span> {accountEmail(application.userId)}</p>
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-200">Screen inventory</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {application.screenDetails.map((screen, index) => (
                      <p key={`${application.id}-${index}`} className="rounded-lg bg-white/5 p-3 text-xs text-slate-300">
                        {screen.name || "Screen"} · {screen.dimensions || "Dimensions not provided"} · {screen.capacity || 0} seats · INR {Number(screen.price || 0).toLocaleString("en-IN")} · {(screen.formats || []).join(", ")}
                      </p>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {application.documentLinks.map((document) => (
                    <button
                      key={document.url}
                      type="button"
                      onClick={() => setPreviewDoc(document)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs text-blue-200 hover:bg-white/5"
                    >
                      <FileText className="h-3.5 w-3.5" /> Preview: {document.name}
                    </button>
                  ))}
                </div>
                {application.reviewNote && (
                  <p className="text-xs text-slate-400">Review note: {application.reviewNote}</p>
                )}
                {application.status === "pending_review" && (
                  <div className="space-y-3 border-t border-white/10 pt-4">
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        "Incomplete verification documents",
                        "Invalid or mismatched GSTIN",
                        "Screen pricing or specs unclear",
                      ].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            setReviewNotes((current) => ({ ...current, [application.id]: preset }))
                          }
                          className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/10"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                    <label className="block text-xs text-slate-300">
                      Review note (required when rejecting)
                      <textarea
                        value={reviewNotes[application.id] || ""}
                        onChange={(event) => setReviewNotes((current) => ({ ...current, [application.id]: event.target.value }))}
                        maxLength={1000}
                        rows={2}
                        className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950/70 px-3 py-2 text-sm text-white outline-none focus:border-purple-400/60"
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={pendingApplicationId === application.id}
                        onClick={() => void reviewApplication(application.id, "approved")}
                        className="rounded-lg bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
                      >
                        {pendingApplicationId === application.id ? "Saving…" : "Approve and list venue"}
                      </button>
                      <button
                        type="button"
                        disabled={pendingApplicationId === application.id}
                        onClick={() => void reviewApplication(application.id, "rejected")}
                        className="rounded-lg bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-50"
                      >
                        Reject application
                      </button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section id="account-access" className="glass-card scroll-mt-24 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-blue-300" />
          <h2 className="text-lg font-semibold">Account access</h2>
        </div>
        <p className="text-xs text-slate-400">
          Network staff operate the network portal. Venue-partner access is granted only after an administrator approves a theatre application.
        </p>
        {accounts.length === 0 ? (
          <p className="text-sm text-slate-400">No registered accounts yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-slate-400">
                  <th className="pb-3 pr-4">Account</th>
                  <th className="pb-3 pr-4">Email</th>
                  <th className="pb-3 pr-4">Phone</th>
                  <th className="pb-3 pr-4">City</th>
                  <th className="pb-3 pr-4">Role</th>
                  <th className="pb-3">Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredAccounts.map((account) => (
                  <tr key={account.id}>
                    <td className="py-3 pr-4 text-white">{account.fullName || "—"}</td>
                    <td className="py-3 pr-4 text-slate-300">{account.email}</td>
                    <td className="py-3 pr-4 text-slate-300">{account.phone || "—"}</td>
                    <td className="py-3 pr-4 text-slate-300">{account.city || "—"}</td>
                    <td className="py-3 pr-4 capitalize text-slate-200">{account.role}</td>
                    <td className="py-3">
                      {account.id === currentAdminId ? (
                        <span className="text-xs text-slate-500">Current admin</span>
                      ) : (
                        <select
                          aria-label={`Set role for ${account.email}`}
                          value={account.role}
                          disabled={pendingUserId === account.id}
                          onChange={(event) => void updateRole(account.id, event.target.value)}
                          className="rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white disabled:opacity-50"
                        >
                          {[...(account.role === "venue_partner" ? ["venue_partner"] : []), ...ROLES].map((role) => (
                            <option key={role} value={role}>
                              {role}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section id="project-records" className="glass-card scroll-mt-24 rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-semibold">Surprise projects ({projects.length})</h2>
        {projects.length === 0 ? (
          <p className="text-sm text-slate-400">No database projects yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-slate-400">
                  <th className="pb-3 pr-4">Project</th>
                  <th className="pb-3 pr-4">Customer</th>
                  <th className="pb-3 pr-4">Recipient</th>
                  <th className="pb-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {projects.map((project) => (
                  <tr key={project.id}>
                    <td className="py-3 pr-4 text-white">{project.title}</td>
                    <td className="py-3 pr-4 text-slate-300">{accountEmail(project.userId)}</td>
                    <td className="py-3 pr-4 text-slate-300">{project.receiverName}</td>
                    <td className="py-3 text-slate-200">{project.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section id="booking-records" className="glass-card scroll-mt-24 rounded-2xl p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-amber-300" />
            <h2 className="text-lg font-semibold">
              Bookings ({filteredBookings.length}
              {filteredBookings.length !== bookings.length ? ` of ${bookings.length}` : ""})
            </h2>
          </div>
          {bookings.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={bookingStatusFilter}
                onChange={(e) => setBookingStatusFilter(e.target.value)}
                aria-label="Filter bookings by status"
                className="rounded-lg border border-white/15 bg-slate-950 px-3 py-1.5 text-xs text-white"
              >
                <option value="all">All statuses</option>
                <option value="Pending Review">Pending Review</option>
                <option value="Awaiting Venue Confirmation">Awaiting Venue Confirmation</option>
                <option value="Payment Pending">Payment Pending</option>
                <option value="Confirmed">Confirmed</option>
                <option value="Completed">Completed</option>
                <option value="Rejected">Rejected</option>
              </select>
              <button
                type="button"
                onClick={exportBookingsCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>
          )}
        </div>
        {filteredBookings.length === 0 ? (
          <p className="text-sm text-slate-400">No matching bookings.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-slate-400">
                  <th className="pb-3 pr-4">Reference</th>
                  <th className="pb-3 pr-4">Customer</th>
                  <th className="pb-3 pr-4">Date / Slot</th>
                  <th className="pb-3 pr-4">Amount</th>
                  <th className="pb-3">Status / action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredBookings.map((booking) => (
                  <tr key={booking.id}>
                    <td className="py-3 pr-4 font-mono text-xs text-amber-300">
                      {booking.bookingReference}
                    </td>
                    <td className="py-3 pr-4 text-slate-200">{accountEmail(booking.userId)}</td>
                    <td className="py-3 pr-4 text-slate-300">
                      {booking.slotDate} · {booking.slotTime}
                    </td>
                    <td className="py-3 pr-4 text-white">
                      ₹{booking.totalAmountInr.toLocaleString("en-IN")}
                    </td>
                    <td className="py-3">
                      <select
                        aria-label={`Set status for booking ${booking.bookingReference}`}
                        value={booking.status}
                        disabled={pendingBookingId === booking.id}
                        onChange={(event) => void updateBookingStatus(booking.id, event.target.value)}
                        className="rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white disabled:opacity-50"
                      >
                        {[booking.status, "Under Review", "Venue Approved", "Awaiting Venue Confirmation", "Payment Pending", "Confirmed", "Rejected", "Completed"]
                          .filter((status, index, list) => list.indexOf(status) === index)
                          .filter((status) => status !== "Payment Pending" || !booking.isDemoVenue || status === booking.status)
                          .map((status) => <option key={status} value={status}>{status}</option>)}
                      </select>
                      {booking.isDemoVenue && (
                        <p className="mt-1 text-[10px] text-amber-300">Sample listing; payment approval disabled.</p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section id="payment-records" className="glass-card scroll-mt-24 rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-semibold">Payment records ({payments.length})</h2>
        <p className="text-xs text-slate-400">
          Payment status and amounts only. Gateway signatures and credentials are never displayed.
        </p>
        {payments.length === 0 ? (
          <p className="text-sm text-slate-400">No database payments yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-slate-400">
                  <th className="pb-3 pr-4">Customer</th>
                  <th className="pb-3 pr-4">Amount</th>
                  <th className="pb-3 pr-4">Payment</th>
                  <th className="pb-3">Refund</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {payments.map((payment) => (
                  <tr key={payment.id}>
                    <td className="py-3 pr-4 text-slate-200">{accountEmail(payment.userId)}</td>
                    <td className="py-3 pr-4 text-white">
                      ₹{payment.amountInr.toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 pr-4 text-slate-200">{payment.status}</td>
                    <td className="py-3 text-slate-200">{payment.refundStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section id="venues" className="glass-card scroll-mt-24 rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-semibold">Venues ({venues.length})</h2>
        {venues.length === 0 ? (
          <p className="text-sm text-slate-400">No database venues yet.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {venues.map((venue) => (
              <div key={venue.id} className="rounded-xl border border-white/10 bg-black/20 p-4">
                <p className="font-semibold text-white">{venue.name}</p>
                <p className="mt-1 text-xs text-slate-400">
                  {venue.city} · {venue.category} · {venue.isActive ? "Active" : "Inactive"}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section id="application-audit" className="glass-card scroll-mt-24 rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Theatre application decision history ({applicationAudit.length})</h2>
          <p className="mt-1 text-xs text-slate-400">
            Past approval decisions, including the reviewer and any recorded reason.
          </p>
        </div>
        {applicationAudit.length === 0 ? (
          <p className="text-sm text-slate-400">No reviewed theatre applications yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-slate-400">
                  <th className="pb-3 pr-4">Venue / business</th>
                  <th className="pb-3 pr-4">Decision</th>
                  <th className="pb-3 pr-4">Reviewer</th>
                  <th className="pb-3 pr-4">Timestamp</th>
                  <th className="pb-3">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {applicationAudit.map((review) => (
                  <tr key={review.id}>
                    <td className="py-3 pr-4 text-slate-200">
                      <p>{review.venueName}</p>
                      <p className="mt-1 text-xs text-slate-500">{review.businessName}</p>
                    </td>
                    <td className="py-3 pr-4">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        review.decision === "approved"
                          ? "bg-emerald-500/15 text-emerald-200"
                          : "bg-rose-500/15 text-rose-200"
                      }`}>
                        {review.decision}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-slate-300">
                      {review.reviewerName || review.reviewerEmail || review.reviewerId || "Unavailable"}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap text-slate-300">
                      {new Date(review.reviewedAt).toLocaleString()}
                    </td>
                    <td className="py-3 text-slate-300">{review.reviewNote || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {previewDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${previewDoc.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="glass-card flex h-[80vh] w-full max-w-4xl flex-col rounded-2xl border border-white/15 bg-[#0b0f1c] p-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-sm font-semibold text-white">{previewDoc.name}</h3>
              <div className="flex items-center gap-2">
                <a
                  href={previewDoc.url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-blue-200 hover:bg-white/10"
                >
                  Open in new tab
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
                >
                  Close
                </button>
              </div>
            </div>
            <iframe
              src={previewDoc.url}
              title={previewDoc.name}
              className="mt-3 flex-1 w-full rounded-xl border border-white/10 bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
}
