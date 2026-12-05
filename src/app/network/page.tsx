import { Activity, CreditCard, LogIn } from "lucide-react";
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

const EVENT_LABELS: Record<string, string> = {
  sign_in_succeeded: "Signed in",
  checkout_started: "Checkout started",
  payment_cancelled: "Payment cancelled by user",
  booking_cancelled: "Booking cancelled by customer",
};

export default async function NetworkMonitorPage() {
  const { supabase } = await requireAccountRole(["network", "venue_partner", "admin"]);
  const { data, error } = await supabase.rpc("get_network_activity");

  if (error) {
    throw new Error(`Unable to load network activity: ${error.message}`);
  }

  const events = (data || []) as NetworkActivity[];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div>
        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-purple-300">
          Network Operations
        </span>
        <h1 className="text-3xl font-bold mt-1">Activity Monitor</h1>
        <p className="mt-2 text-sm text-slate-400">
          Recent account sign-ins and customer-reported checkout activity, including account email.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="glass-card rounded-2xl p-5">
          <Activity className="h-5 w-5 text-purple-300" />
          <p className="mt-3 text-xs text-slate-400">Events shown</p>
          <p className="text-2xl font-bold">{events.length}</p>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <LogIn className="h-5 w-5 text-blue-300" />
          <p className="mt-3 text-xs text-slate-400">Successful sign-ins</p>
          <p className="text-2xl font-bold">
            {events.filter((event) => event.event_type === "sign_in_succeeded").length}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <CreditCard className="h-5 w-5 text-amber-300" />
          <p className="mt-3 text-xs text-slate-400">Customer cancellations</p>
          <p className="text-2xl font-bold">
            {
              events.filter((event) =>
                ["booking_cancelled", "payment_cancelled"].includes(event.event_type)
              ).length
            }
          </p>
        </div>
      </div>

      <section className="glass-card rounded-2xl p-6 space-y-4">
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
