"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sparkles,
  Menu,
  X,
  Film,
  ShieldCheck,
  LayoutDashboard,
  LogOut,
  Network,
  Shield,
} from "lucide-react";
import { AccountRole } from "@/lib/auth/roles";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/studio", label: "Surprise Studio" },
  { href: "/venues", label: "Venues" },
  { href: "/book", label: "Book Screen" },
];

export function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [role, setRole] = useState<AccountRole | null>(null);
  const [authMessage, setAuthMessage] = useState<string | null>(null);

  React.useEffect(() => {
    let active = true;

    const clearAccount = () => {
      localStorage.removeItem("surprizo_account_id");
      if (active) setRole(null);
    };

    if (!isSupabaseConfigured()) {
      try {
        const demoUser = JSON.parse(localStorage.getItem("surprizo_demo_user") || "null");
        if (demoUser?.email && active) {
          localStorage.setItem("surprizo_account_id", `demo:${demoUser.email.toLowerCase()}`);
          setRole("customer");
        }
      } catch {
        localStorage.removeItem("surprizo_demo_user");
        clearAccount();
      }

      return () => {
        active = false;
      };
    }

    const supabase = createClient();
    const loadRole = async (userId: string) => {
      const { data: profile, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", userId)
        .maybeSingle();

      if (!active) return;
      if (error || !profile) {
        setAuthMessage(error?.message || "Account profile is unavailable.");
        setRole(null);
        return;
      }

      if (["customer", "admin", "network", "venue_partner"].includes(profile.role)) {
        localStorage.setItem("surprizo_account_id", userId);
        setRole(profile.role as AccountRole);
      } else {
        setAuthMessage("This account role is not supported.");
        setRole(null);
      }
    };

    const loadUser = async () => {
      const { data, error } = await supabase.auth.getUser();
      if (!active) return;
      if (error) {
        setAuthMessage(error.message);
        clearAccount();
        return;
      }
      if (data.user) await loadRole(data.user.id);
      else clearAccount();
    };

    void loadUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setTimeout(() => void loadRole(session.user.id), 0);
      } else {
        clearAccount();
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleSignOut = async () => {
    if (isSupabaseConfigured()) {
      const { error } = await createClient().auth.signOut();
      if (error) {
        setAuthMessage(error.message);
        return;
      }
    }

    localStorage.removeItem("surprizo_demo_user");
    localStorage.removeItem("surprizo_account_id");
    document.cookie = "surprizo_demo_session=; Path=/; Max-Age=0; SameSite=Lax";
    setRole(null);
    setMobileOpen(false);
    window.location.assign("/");
  };

  const roleLinks = [
    ...(role === "customer" ? [{ href: "/dashboard", label: "My Dashboard" }] : []),
    ...(role === "admin"
      ? [
          { href: "/admin", label: "Admin" },
          { href: "/network", label: "Network Monitor" },
        ]
      : []),
    ...(role === "network" ? [{ href: "/network", label: "Network Monitor" }] : []),
  ];

  if (pathname === "/auth") return null;

  return (
    <header className="fixed top-0 inset-x-0 z-50 border-b border-white/10 bg-[#06070a]/80 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-600 via-blue-600 to-amber-500 p-[1px]">
            <div className="w-full h-full rounded-[11px] bg-[#06070a] flex items-center justify-center">
              <Film className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
            </div>
          </div>
          <div>
            <span className="text-lg font-bold tracking-wider text-white">
              SURPRI<span className="text-amber-400">ZO</span>
            </span>
            <span className="hidden sm:block text-[10px] tracking-[0.2em] uppercase text-slate-400 -mt-1">
              Big Screen Moments
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1">
          {[...NAV_LINKS, ...roleLinks].map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-all ${
                  active
                    ? "bg-white/10 text-white border border-white/15"
                    : "text-slate-300 hover:text-white hover:bg-white/5"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          {role ? (
            <button
              onClick={handleSignOut}
              className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-white px-3 py-2 rounded-lg hover:bg-white/5 transition"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          ) : (
            <Link
              href="/auth"
              className="text-sm font-medium text-slate-300 hover:text-white px-3 py-2 rounded-lg hover:bg-white/5 transition"
            >
              Sign In / Sign Up
            </Link>
          )}
          <Link
            href="/studio"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 shadow-lg shadow-purple-500/25 transition"
          >
            <Sparkles className="w-4 h-4 text-amber-300" />
            Create Surprise
          </Link>
        </div>

        {/* Mobile menu toggle */}
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="md:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-white/10 bg-[#0b0f1c]/95 backdrop-blur-xl px-4 py-4 space-y-2">
          {[...NAV_LINKS, ...roleLinks].map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className={`block px-3.5 py-2.5 rounded-lg text-sm font-medium ${
                pathname === link.href
                  ? "bg-purple-600/20 text-white border border-purple-500/30"
                  : "text-slate-300 hover:bg-white/5"
              }`}
            >
              {link.label}
            </Link>
          ))}
          <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
            {role ? (
              <button
                onClick={handleSignOut}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border border-white/15 text-slate-200"
              >
                <LogOut className="w-4 h-4" /> Sign Out
              </button>
            ) : (
              <Link
                href="/auth"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border border-white/15 text-slate-200"
              >
                <LayoutDashboard className="w-4 h-4" /> Sign In / Sign Up
              </Link>
            )}
            <Link
              href="/studio"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-purple-600 to-blue-600"
            >
              <Sparkles className="w-4 h-4 text-amber-300" /> Create a Surprise
            </Link>
          </div>
          {authMessage && <p className="text-[11px] text-rose-300">{authMessage}</p>}
          <div className="pt-2 flex items-center gap-2 text-xs text-slate-400">
            {role === "admin" ? (
              <Shield className="w-4 h-4 text-amber-400" />
            ) : role === "network" ? (
              <Network className="w-4 h-4 text-purple-300" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-amber-400" />
            )}
            <span>{role ? `${role} account` : "Demo Mode Active — No real venue bookings charged"}</span>
          </div>
        </div>
      )}
    </header>
  );
}
