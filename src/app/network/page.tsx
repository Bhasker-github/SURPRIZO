import { Activity, ArrowRight, Building2, CircleDollarSign, Clock3, LogIn } from "lucide-react";
import DashboardRefreshControl from "@/components/DashboardRefreshControl";
import { requireAccountRole } from "@/lib/auth/roles";

interface NetworkActivity {
  id: number;
  user_id: string;
  user_email: string;
  full_name: string | null;
  event_type: string;
  booking_reference: string | null;
  amount_inr: number | null;
  created_at: string;
}

interface NetworkVenueApplication {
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

export default async function NetworkMonitorPage() {
  const { supabase } = await requireAccountRole(["network"]);
  const [activityResult, applicationsResult, venuesResult] = await Promise.all([
    supabase.rpc("get_network_activity"),
    supabase.rpc("get_network_venue_application_queue"),
    supabase
      .from("venues")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true)
      .eq("is_demo", false),
  ]);

  if (activityResult.error) {
    throw new Error(`Unable to load network activity: ${activityResult.error.message}`);
  }
  if (venuesResult.error) {
    throw new Error(`Unable to load active venues: ${venuesResult.error.message}`);
  }
  const events = (activityResult.data || []) as NetworkActivity[];
  const applicationsUnavailable = Boolean(applicationsResult.error);
  const applications = applicationsUnavailable
    ? []
    : (applicationsResult.data || []) as NetworkVenueApplication[];
  const pendingApplications = applicationsUnavailable
    ? null
    : applications.filter((application) => application.status === "pending_review").length;
  const successfulSignIns = events.filter((event) => event.event_type === "sign_in_succeeded").length;
  const checkoutStarts = events.filter((event) => event.event_type === "checkout_started").length;
  const cancellations = events.filter((event) =>
    ["booking_cancelled", "payment_cancelled"].includes(event.event_type),
  ).length;
  const activityBreakdown = [
    { label: "Successful sign-ins", count: successfulSignIns, color: "bg-blue-400" },
    { label: "Checkout starts", count: checkoutStarts, color: "bg-amber-400" },
    { label: "Customer cancellations", count: cancellations, color: "bg-rose-400" },
  ];
  const maxActivityCount = Math.max(...activityBreakdown.map((item) => item.count), 1);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <header className="glass-card overflow-hidden rounded-3xl border border-blue-400/15 bg-gradient-to-br from-slate-900 via-slate-950 to-blue-950/50 p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-blue-300">
              <Activity className="h-4 w-4" />
              Network operations
            </div>
            <h1 className="mt-3 text-3xl font-bold text-white sm:text-4xl">Operations dashboard</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
              Track partner onboarding and platform activity. Application approvals and account-role changes remain admin-only.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <DashboardRefreshControl />
            <a
              href="#partner-pipeline"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-blue-300"
            >
              Partner pipeline
              <span className="rounded-full bg-slate-950/15 px-2 py-0.5 text-xs">
                {pendingApplications === null ? "—" : pendingApplications}
              </span>
            </a>
            <a
              href="#recent-activity"
              className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              Activity log
            </a>
          </div>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Partner applications",
            value: applicationsUnavailable ? "—" : applications.length,
            detail: applicationsUnavailable
              ? "Application queue unavailable"
              : `${pendingApplications} awaiting admin review`,
            icon: Building2,
            tone: "text-amber-300",
            href: "#partner-pipeline",
          },
          {
            label: "Active partner venues",
            value: venuesResult.count || 0,
            detail: "Live, non-demo listings",
            icon: Building2,
            tone: "text-emerald-300",
            href: "#partner-pipeline",
          },
          {
            label: "Successful sign-ins",
            value: successfulSignIns,
            detail: `Of ${events.length} latest activity events`,
            icon: LogIn,
            tone: "text-blue-300",
            href: "#recent-activity",
          },
          {
            label: "Customer cancellations",
            value: cancellations,
            detail: "Booking or payment cancellation events",
            icon: CircleDollarSign,
            tone: "text-rose-300",
            href: "#recent-activity",
          },
        ].map((metric) => {
          const Icon = metric.icon;
          return (
            <a
              key={metric.label}
              href={metric.href}
              className="glass-card group rounded-2xl border border-white/10 p-5 transition hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
            >
              <div className="flex items-start justify-between gap-3">
                <span className={`rounded-xl bg-white/5 p-2 ${metric.tone}`}><Icon className="h-5 w-5" /></span>
                <ArrowRight className="h-4 w-4 text-slate-500 transition group-hover:translate-x-1 group-hover:text-white" />
              </div>
              <p className="mt-4 text-3xl font-bold text-white">{metric.value.toLocaleString("en-IN")}</p>
              <p className="mt-1 text-sm font-medium text-slate-200">{metric.label}</p>
              <p className="mt-1 text-xs text-slate-500">{metric.detail}</p>
            </a>
          );
        })}
      </div>

      <section className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="glass-card rounded-2xl border border-white/10 p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-white">Activity pulse</h2>
              <p className="mt-1 text-xs text-slate-400">Breakdown of the latest {events.length} events returned by the activity feed.</p>
            </div>
            <Clock3 className="h-5 w-5 text-blue-300" />
          </div>
          <div className="mt-6 space-y-5">
            {activityBreakdown.map((item) => (
              <div key={item.label}>
                <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                  <span className="text-slate-300">{item.label}</span>
                  <span className="font-semibold text-white">{item.count.toLocaleString("en-IN")}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/5">
                  <div
                    className={`h-full rounded-full ${item.color} transition-all`}
                    style={{ width: `${(item.count / maxActivityCount) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="glass-card rounded-2xl border border-white/10 p-6">
          <h2 className="text-lg font-semibold text-white">Network workspace</h2>
          <p className="mt-1 text-xs text-slate-400">Quick access to the areas you monitor most.</p>
          <div className="mt-5 space-y-2">
            <a href="#partner-pipeline" className="flex items-center justify-between rounded-xl border border-white/10 px-4 py-3 text-sm text-slate-200 transition hover:bg-white/5">
              <span>Review partner pipeline</span><ArrowRight className="h-4 w-4 text-slate-500" />
            </a>
            <a href="#recent-activity" className="flex items-center justify-between rounded-xl border border-white/10 px-4 py-3 text-sm text-slate-200 transition hover:bg-white/5">
              <span>Inspect recent activity</span><ArrowRight className="h-4 w-4 text-slate-500" />
            </a>
          </div>
          <p className="mt-4 rounded-xl bg-blue-400/5 px-4 py-3 text-xs leading-5 text-blue-100/80">
            Network access is read-only for applications. Contact an administrator for approval decisions or account-role changes.
          </p>
        </div>
      </section>

      <section id="partner-pipeline" className="glass-card scroll-mt-24 rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Theatre partner pipeline <span className="text-sm font-normal text-slate-400">({applicationsUnavailable ? "unavailable" : `${applications.length} latest`})</span></h2>
          <p className="mt-1 text-xs text-slate-400">
            Network operators can monitor applications. Only administrators can approve or reject them.
          </p>
        </div>
        {applicationsUnavailable ? (
          <div role="alert" className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-4">
            <p className="text-sm font-semibold text-amber-100">Partner applications are temporarily unavailable.</p>
            <p className="mt-1 text-xs leading-5 text-slate-300">
              The rest of the Network dashboard is available. An administrator must apply the pending database migration to restore this queue.
            </p>
          </div>
        ) : applications.length === 0 ? (
          <p className="text-sm text-slate-400">No theatre applications have been submitted.</p>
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
                {applications.map((application) => (
                  <tr key={application.id}>
                    <td className="py-3 pr-4 text-white">{application.venue_name}</td>
                    <td className="py-3 pr-4 text-slate-300">{application.business_name}</td>
                    <td className="py-3 pr-4 text-slate-300">{application.city}, {application.state}</td>
                    <td className="py-3 pr-4 whitespace-nowrap text-slate-400">
                      {new Date(application.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3 capitalize text-slate-200">{application.status.replace("_", " ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section id="recent-activity" className="glass-card scroll-mt-24 rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Recent activity</h2>
          <p className="mt-1 text-xs text-slate-400">
            Activity records are append-only. A cancellation records the customer action; it does not confirm a gateway refund.
          </p>
        </div>
        {events.length === 0 ? (
          <p className="text-sm text-slate-400">No activity has been recorded yet.</p>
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
                {events.map((event) => (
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
    </div>
  );
}
