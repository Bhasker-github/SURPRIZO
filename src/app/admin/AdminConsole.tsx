"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Users } from "lucide-react";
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

interface AdminConsoleProps {
  accounts: AdminAccount[];
  bookings: AdminBooking[];
  payments: AdminPayment[];
  projects: AdminProject[];
  venues: AdminVenue[];
  currentAdminId: string;
}

const ROLES = ["customer", "network", "venue_partner", "admin"] as const;

export default function AdminConsole({
  accounts,
  bookings,
  payments,
  projects,
  venues,
  currentAdminId,
}: AdminConsoleProps) {
  const router = useRouter();
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [pendingBookingId, setPendingBookingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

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

  const accountEmail = (userId: string) =>
    accounts.find((account) => account.id === userId)?.email || "Account unavailable";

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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[
        { label: "Accounts", value: accounts.length },
        { label: "Bookings", value: bookings.length },
        { label: "Payments", value: payments.length },
        { label: "Projects", value: projects.length },
      ].map((item) => (
        <div key={item.label} className="glass-card rounded-2xl p-5">
          <p className="text-xs text-slate-400">{item.label}</p>
          <p className="mt-1 text-2xl font-bold text-white">{item.value}</p>
        </div>
      ))}
      </div>

      <section className="glass-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-blue-300" />
          <h2 className="text-lg font-semibold">Account access</h2>
        </div>
        <p className="text-xs text-slate-400">
          Customers see only their own account. Network and venue-partner roles can monitor account and payment activity.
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
                {accounts.map((account) => (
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
                          {ROLES.map((role) => (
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

      <section className="glass-card rounded-2xl p-6 space-y-4">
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

      <section className="glass-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-amber-300" />
          <h2 className="text-lg font-semibold">Bookings ({bookings.length})</h2>
        </div>
        {bookings.length === 0 ? (
          <p className="text-sm text-slate-400">No database bookings yet.</p>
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
                {bookings.map((booking) => (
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
                        {[booking.status, "Awaiting Venue Confirmation", "Payment Pending", "Rejected", "Completed"]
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

      <section className="glass-card rounded-2xl p-6 space-y-4">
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

      <section className="glass-card rounded-2xl p-6 space-y-4">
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
    </div>
  );
}
