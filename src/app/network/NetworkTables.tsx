"use client";

import { useState } from "react";
import { Download, Search } from "lucide-react";

export interface NetworkActivityRow {
  id: number;
  user_id: string;
  user_email: string;
  full_name: string | null;
  event_type: string;
  booking_reference: string | null;
  amount_inr: number | null;
  created_at: string;
}

export interface NetworkVenueApplicationRow {
  id: string;
  business_name: string;
  venue_name: string;
  city: string;
  state: string;
  status: string;
  created_at: string;
}

const EVENT_LABELS: Record<string, string> = {
  sign_in_succeeded: "Signed in",
  checkout_started: "Checkout started",
  payment_cancelled: "Payment cancelled by user",
  booking_cancelled: "Booking cancelled by customer",
};

interface NetworkTablesProps {
  applications: NetworkVenueApplicationRow[];
  applicationsUnavailable: boolean;
  events: NetworkActivityRow[];
}

export default function NetworkTables({
  applications,
  applicationsUnavailable,
  events,
}: NetworkTablesProps) {
  const [pipelineQuery, setPipelineQuery] = useState("");
  const [pipelineStatus, setPipelineStatus] = useState<"all" | "pending_review" | "approved" | "rejected">("all");
  const [activityQuery, setActivityQuery] = useState("");
  const [activityType, setActivityType] = useState<string>("all");

  const normalizedPipelineQuery = pipelineQuery.trim().toLowerCase();
  const filteredApplications = applications.filter((app) => {
    if (pipelineStatus !== "all" && app.status !== pipelineStatus) return false;
    if (!normalizedPipelineQuery) return true;
    return [app.venue_name, app.business_name, app.city, app.state]
      .join(" ")
      .toLowerCase()
      .includes(normalizedPipelineQuery);
  });

  const normalizedActivityQuery = activityQuery.trim().toLowerCase();
  const filteredEvents = events.filter((event) => {
    if (activityType !== "all" && event.event_type !== activityType) return false;
    if (!normalizedActivityQuery) return true;
    return [event.full_name || "", event.user_email, event.booking_reference || "", event.event_type]
      .join(" ")
      .toLowerCase()
      .includes(normalizedActivityQuery);
  });

  const exportCsv = (filename: string, header: string[], rows: string[][]) => {
    const csv = [header, ...rows]
      .map((cols) => cols.map((c) => `"${c.replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <section id="partner-pipeline" className="glass-card scroll-mt-24 rounded-2xl p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">
              Theatre partner pipeline{" "}
              <span className="text-sm font-normal text-slate-400">
                ({applicationsUnavailable ? "unavailable" : `${filteredApplications.length} of ${applications.length}`})
              </span>
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Network operators can monitor applications. Only administrators can approve or reject them.
            </p>
          </div>
          {!applicationsUnavailable && applications.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={pipelineQuery}
                  onChange={(e) => setPipelineQuery(e.target.value)}
                  placeholder="Filter theatre or city…"
                  aria-label="Filter partner applications"
                  className="rounded-lg border border-white/10 bg-slate-950/70 py-1.5 pl-8 pr-2.5 text-xs text-white placeholder:text-slate-500 outline-none focus:border-blue-400/60"
                />
              </div>
              <select
                value={pipelineStatus}
                onChange={(e) => setPipelineStatus(e.target.value as typeof pipelineStatus)}
                aria-label="Filter partner status"
                className="rounded-lg border border-white/10 bg-slate-950/70 px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-blue-400/60"
              >
                <option value="all">All statuses</option>
                <option value="pending_review">Pending review</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  exportCsv(
                    `network-pipeline-${new Date().toISOString().slice(0, 10)}.csv`,
                    ["Theatre", "Business", "City", "State", "Submitted", "Status"],
                    filteredApplications.map((a) => [
                      a.venue_name,
                      a.business_name,
                      a.city,
                      a.state,
                      a.created_at,
                      a.status,
                    ]),
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-white/10"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
            </div>
          )}
        </div>

        {applicationsUnavailable ? (
          <div role="alert" className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-4">
            <p className="text-sm font-semibold text-amber-100">Partner applications are temporarily unavailable.</p>
            <p className="mt-1 text-xs leading-5 text-slate-300">
              The rest of the Network dashboard is available. An administrator must apply the pending database migration to restore this queue.
            </p>
          </div>
        ) : filteredApplications.length === 0 ? (
          <p className="text-sm text-slate-400">No matching theatre applications.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-slate-400">
                  <th className="pb-3 pr-4">Theatre</th>
                  <th className="pb-3 pr-4">Business</th>
                  <th className="pb-3 pr-4">Location</th>
                  <th className="pb-3 pr-4">Submitted</th>
                  <th className="pb-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredApplications.map((application) => (
                  <tr key={application.id}>
                    <td className="py-3 pr-4 font-medium text-white">{application.venue_name}</td>
                    <td className="py-3 pr-4 text-slate-300">{application.business_name}</td>
                    <td className="py-3 pr-4 text-slate-300">{application.city}, {application.state}</td>
                    <td className="py-3 pr-4 whitespace-nowrap text-slate-400">
                      {new Date(application.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                        application.status === "approved"
                          ? "bg-emerald-500/15 text-emerald-200"
                          : application.status === "rejected"
                            ? "bg-rose-500/15 text-rose-200"
                            : "bg-amber-500/15 text-amber-200"
                      }`}>
                        {application.status.replace("_", " ")}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section id="recent-activity" className="glass-card scroll-mt-24 rounded-2xl p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">
              Recent activity{" "}
              <span className="text-sm font-normal text-slate-400">
                ({filteredEvents.length} of {events.length})
              </span>
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Activity records are append-only. A cancellation records the customer action; it does not confirm a gateway refund.
            </p>
          </div>
          {events.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={activityQuery}
                  onChange={(e) => setActivityQuery(e.target.value)}
                  placeholder="Search email or ref…"
                  aria-label="Search recent activity"
                  className="rounded-lg border border-white/10 bg-slate-950/70 py-1.5 pl-8 pr-2.5 text-xs text-white placeholder:text-slate-500 outline-none focus:border-blue-400/60"
                />
              </div>
              <select
                value={activityType}
                onChange={(e) => setActivityType(e.target.value)}
                aria-label="Filter activity event type"
                className="rounded-lg border border-white/10 bg-slate-950/70 px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-blue-400/60"
              >
                <option value="all">All events</option>
                <option value="sign_in_succeeded">Sign-ins</option>
                <option value="checkout_started">Checkouts</option>
                <option value="payment_cancelled">Payment cancelled</option>
                <option value="booking_cancelled">Booking cancelled</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  exportCsv(
                    `network-activity-${new Date().toISOString().slice(0, 10)}.csv`,
                    ["Time", "Name", "Email", "Event", "Booking Reference", "Amount INR"],
                    filteredEvents.map((ev) => [
                      ev.created_at,
                      ev.full_name || "Customer",
                      ev.user_email,
                      ev.event_type,
                      ev.booking_reference || "",
                      ev.amount_inr === null ? "" : String(ev.amount_inr),
                    ]),
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-white/10"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
            </div>
          )}
        </div>

        {filteredEvents.length === 0 ? (
          <p className="text-sm text-slate-400">No matching activity records.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-slate-400">
                  <th className="pb-3 pr-4">Time</th>
                  <th className="pb-3 pr-4">Account</th>
                  <th className="pb-3 pr-4">Event</th>
                  <th className="pb-3 pr-4">Booking reference</th>
                  <th className="pb-3">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredEvents.map((event) => (
                  <tr key={event.id}>
                    <td className="py-3 pr-4 whitespace-nowrap text-slate-300">
                      {new Date(event.created_at).toLocaleString()}
                    </td>
                    <td className="py-3 pr-4">
                      <p className="text-white">{event.full_name || "Customer"}</p>
                      <p className="text-xs text-slate-400">{event.user_email}</p>
                    </td>
                    <td className="py-3 pr-4 text-slate-200">
                      {EVENT_LABELS[event.event_type] || "Account activity"}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-amber-300">
                      {event.booking_reference || "—"}
                    </td>
                    <td className="py-3 text-slate-200">
                      {event.amount_inr === null
                        ? "—"
                        : `₹${event.amount_inr.toLocaleString("en-IN")}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
