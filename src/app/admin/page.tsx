"use client";

import React, { useState } from "react";
import {
  Users,
  CalendarCheck,
  IndianRupee,
  Clock,
  ShieldAlert,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { INITIAL_DEMO_BOOKINGS, DEMO_VENUES } from "@/lib/demo-data";
import { BookingRecord } from "@/lib/types";

export default function AdminDashboardPage() {
  const [bookings, setBookings] = useState<BookingRecord[]>(INITIAL_DEMO_BOOKINGS);

  const updateStatus = (id: string, status: BookingRecord["status"]) => {
    setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, status } : b)));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
            Role-Based Access Control (Admin)
          </span>
          <h1 className="text-3xl font-bold mt-1">SURPRIZO Admin Console</h1>
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs text-amber-200">
          <ShieldAlert className="w-4 h-4" />
          Demo Admin View — Protected by Supabase RLS in production
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {[
          { label: "Total Customers", value: "1,248", icon: Users, color: "text-blue-400" },
          { label: "Total Bookings", value: String(bookings.length), icon: CalendarCheck, color: "text-purple-400" },
          { label: "Test Revenue (INR)", value: "₹7,669", icon: IndianRupee, color: "text-amber-400" },
          { label: "Pending Moderation", value: "1", icon: Clock, color: "text-rose-400" },
        ].map((kpi) => (
          <div key={kpi.label} className="glass-card rounded-2xl p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400">{kpi.label}</p>
              <p className="text-2xl font-bold text-white mt-1">{kpi.value}</p>
            </div>
            <kpi.icon className={`w-7 h-7 ${kpi.color}`} />
          </div>
        ))}
      </div>

      {/* Booking Approval & Media Moderation */}
      <div className="glass-card rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-semibold">Booking Approval & Media Moderation</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-slate-400">
                <th className="pb-3">Reference</th>
                <th className="pb-3">Surprise</th>
                <th className="pb-3">Venue & Slot</th>
                <th className="pb-3">Amount</th>
                <th className="pb-3">Status</th>
                <th className="pb-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {bookings.map((b) => (
                <tr key={b.id}>
                  <td className="py-3.5 font-mono text-xs text-amber-400">{b.bookingReference}</td>
                  <td className="py-3.5 text-white font-medium">{b.projectTitle}</td>
                  <td className="py-3.5 text-xs text-slate-300">
                    {b.venueName} • {b.slotDate} {b.slotTime}
                  </td>
                  <td className="py-3.5 text-white">₹{b.totalAmountInr.toLocaleString("en-IN")}</td>
                  <td className="py-3.5">
                    <span className="px-2.5 py-1 rounded-full text-[11px] bg-white/10 text-slate-200">
                      {b.status}
                    </span>
                  </td>
                  <td className="py-3.5 text-right space-x-2">
                    <button
                      onClick={() => updateStatus(b.id, "Confirmed")}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      onClick={() => updateStatus(b.id, "Rejected")}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Venue Management */}
      <div className="glass-card rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-semibold">Demo Venue & Screen Registry ({DEMO_VENUES.length})</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {DEMO_VENUES.map((v) => (
            <div key={v.id} className="rounded-xl bg-black/40 border border-white/10 p-4 space-y-1">
              <p className="font-semibold text-sm text-white">{v.name}</p>
              <p className="text-xs text-slate-400">
                {v.city} • {v.screens.length} screen(s)
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
