import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Shield,
  Users,
  Activity,
  Server,
  FileSearch,
  Ticket,
  ShieldAlert,
  CalendarCheck,
} from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  ENTERPRISE_ROLE_LABELS,
  ENTERPRISE_ROLE_PERMISSIONS,
  EnterpriseRoleKey,
  hasEnterprisePermission,
} from "@/lib/auth/rbac";

export const dynamic = "force-dynamic";

export default async function SurprizoEnterprisePage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, email, role")
    .eq("id", user.id)
    .maybeSingle();

  const role = (profile?.role as EnterpriseRoleKey) || "customer";
  if (!hasEnterprisePermission(role, "enterprise:read")) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="glass-card rounded-3xl p-8 border border-rose-500/30">
          <h1 className="text-2xl font-bold text-rose-200">Access Denied (403)</h1>
          <p className="text-sm text-slate-400 mt-2">
            Your role ({ENTERPRISE_ROLE_LABELS[role] || role}) does not have access to the SURPRIZO Enterprise Command Center.
          </p>
          <Link
            href="/dashboard"
            className="inline-block mt-6 px-5 py-2.5 rounded-xl bg-purple-600 text-white text-sm font-semibold"
          >
            Return to My Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const [
    { count: totalUsers },
    { count: totalVenues },
    { count: totalBookings },
    { count: activeSessions },
    { count: networkNodes },
    { count: securityEvents },
    { data: recentAudits },
    { data: openTickets },
  ] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("venues").select("id", { count: "exact", head: true }),
    supabase.from("bookings").select("id", { count: "exact", head: true }),
    supabase.from("user_sessions").select("id", { count: "exact", head: true }).eq("is_active", true),
    supabase.from("network_devices").select("id", { count: "exact", head: true }),
    supabase
      .from("audit_logs")
      .select("id", { count: "exact", head: true })
      .in("action", ["FAILED_LOGIN", "SECURITY_EVENT"]),
    supabase
      .from("audit_logs")
      .select("id, action, module_name, actor_email, ip_address, device_details, created_at")
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("support_tickets")
      .select("id, ticket_number, subject, priority, status, created_at")
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
            SURPRIZO Enterprise Governance
          </span>
          <h1 className="text-3xl font-bold mt-1">Command Center</h1>
          <p className="text-xs text-slate-400 mt-1">
            Live PostgreSQL telemetry • Signed in as {profile?.email || user.email} ({ENTERPRISE_ROLE_LABELS[role]})
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin" className="px-4 py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20">
            Admin Console
          </Link>
          <Link href="/network" className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600/30 border border-blue-500/40 text-blue-200">
            Network Operations
          </Link>
        </div>
      </div>

      {/* Live DB KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard label="Registered Accounts" value={totalUsers ?? 0} icon={Users} />
        <StatCard label="Active Device Sessions" value={activeSessions ?? 0} icon={Activity} />
        <StatCard label="Registered Venues" value={totalVenues ?? 0} icon={Shield} />
        <StatCard label="Total Bookings" value={totalBookings ?? 0} icon={CalendarCheck} />
        <StatCard label="Display Network Nodes" value={networkNodes ?? 0} icon={Server} />
        <StatCard label="Security Events" value={securityEvents ?? 0} icon={ShieldAlert} />
      </div>

      {/* RBAC Matrix */}
      <div className="glass-card rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-semibold">Active Role & Permission Matrix</h2>
        <div className="flex flex-wrap gap-2">
          {ENTERPRISE_ROLE_PERMISSIONS[role].map((perm) => (
            <span
              key={perm}
              className="px-2.5 py-1 rounded-lg bg-purple-500/15 border border-purple-500/30 text-xs font-mono text-purple-200"
            >
              {perm}
            </span>
          ))}
        </div>
      </div>

      {/* Audit Logs */}
      <div className="glass-card rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <FileSearch className="w-5 h-5 text-amber-400" /> Immutable Security & Audit Log
        </h2>
        {!recentAudits || recentAudits.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center border border-dashed border-white/10 rounded-xl">
            No audit events recorded yet. Run <code>supabase/enterprise_upgrade.sql</code> to enable live audit logging.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="pb-2.5">Action</th>
                  <th className="pb-2.5">Module</th>
                  <th className="pb-2.5">Actor</th>
                  <th className="pb-2.5">IP / Device</th>
                  <th className="pb-2.5">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {recentAudits.map((evt) => (
                  <tr key={evt.id}>
                    <td className="py-2.5 font-mono text-amber-300">{evt.action}</td>
                    <td className="py-2.5">{evt.module_name}</td>
                    <td className="py-2.5 text-slate-300">{evt.actor_email || "System"}</td>
                    <td className="py-2.5 text-slate-400">
                      {evt.ip_address} ({evt.device_details})
                    </td>
                    <td className="py-2.5 text-slate-400">
                      {new Date(evt.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Support Tickets */}
      <div className="glass-card rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Ticket className="w-5 h-5 text-blue-400" /> Enterprise Helpdesk Tickets
        </h2>
        {!openTickets || openTickets.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center border border-dashed border-white/10 rounded-xl">
            No support tickets found in the database.
          </p>
        ) : (
          <div className="space-y-2 text-xs">
            {openTickets.map((t) => (
              <div key={t.id} className="p-3 rounded-xl bg-black/40 border border-white/10 flex justify-between">
                <span>
                  <strong className="font-mono text-amber-300">{t.ticket_number}</strong> — {t.subject}
                </span>
                <span className="uppercase text-blue-300">{t.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="glass-card rounded-2xl p-5 flex items-center justify-between">
      <div>
        <p className="text-xs text-slate-400">{label}</p>
        <p className="text-2xl font-bold text-white mt-1">{value}</p>
      </div>
      <Icon className="w-6 h-6 text-amber-400" />
    </div>
  );
}
