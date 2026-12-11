"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  Film,
  LayoutDashboard,
  LogOut,
  Menu,
  Sparkles,
  X,
} from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import NotificationBell from "./NotificationBell";

interface NavigationLink {
  href: string;
  label: string;
}

interface PortalNavigation {
  home: string;
  label: string;
  links: NavigationLink[];
  accent: "amber" | "blue" | "purple";
}

const PUBLIC_LINKS: NavigationLink[] = [
  { href: "/home", label: "Home" },
  { href: "/studio", label: "Surprise Studio" },
  { href: "/venues", label: "Venues" },
  { href: "/book", label: "Book Screen" },
];

const PORTAL_LINKS: Array<NavigationLink & { roles: string[] }> = [
  { href: "/dashboard", label: "Customer Dashboard", roles: ["customer", "venue_partner", "network", "admin"] },
  { href: "/theatre", label: "Theatre Portal", roles: ["venue_partner", "admin"] },
  { href: "/enterprise", label: "Enterprise Command", roles: ["customer", "venue_partner", "network", "admin"] },
  { href: "/admin", label: "Admin Dashboard", roles: ["admin"] },
  { href: "/network", label: "Network Monitor", roles: ["network", "admin"] },
];

function getDefaultPortalForRole(role: string | null): { href: string; label: string } {
  if (role === "admin") return { href: "/admin", label: "Admin Console" };
  if (role === "network") return { href: "/network", label: "Network Monitor" };
  if (role === "venue_partner") return { href: "/theatre", label: "Theatre Portal" };
  return { href: "/dashboard", label: "Dashboard" };
}

function getPortalNavigation(pathname: string): PortalNavigation | null {
  if (pathname.startsWith("/theatre")) {
    return {
      home: "/theatre",
      label: "THEATRE PARTNER PORTAL",
      accent: "amber",
      links: [
        { href: "/theatre", label: "Slot Calendar" },
        { href: "/theatre#booking-requests", label: "Booking Requests" },
        { href: "/dashboard", label: "Customer View" },
      ],
    };
  }

  if (pathname.startsWith("/admin")) {
    return {
      home: "/admin",
      label: "ADMIN CONSOLE",
      accent: "amber",
      links: [
        { href: "/admin", label: "Overview" },
        { href: "/admin#theatre-applications", label: "Theatre Applications" },
        { href: "/admin#account-access", label: "Accounts & Roles" },
        { href: "/admin#booking-records", label: "Bookings" },
        { href: "/admin#payment-records", label: "Payments" },
      ],
    };
  }

  if (pathname.startsWith("/network")) {
    return {
      home: "/network",
      label: "NETWORK OPERATIONS",
      accent: "blue",
      links: [
        { href: "/network", label: "Operations Overview" },
        { href: "/network#partner-pipeline", label: "Partner Pipeline" },
        { href: "/network#recent-activity", label: "Activity Log" },
      ],
    };
  }

  if (pathname.startsWith("/dashboard")) {
    return {
      home: "/dashboard",
      label: "CUSTOMER & THEATRE PARTNER",
      accent: "purple",
      links: [
        { href: "/dashboard", label: "My Dashboard" },
        { href: "/dashboard#saved-projects", label: "My Projects" },
        { href: "/dashboard#booking-history", label: "Bookings" },
        { href: "/dashboard#theatre-application-title", label: "Register a Theatre" },
      ],
    };
  }

  return null;
}

const activeLinkClass =
  "border border-white/15 bg-white/10 text-white";
const idleLinkClass =
  "border border-transparent text-slate-300 hover:bg-white/5 hover:text-white";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const portalsMenuRef = useRef<HTMLDetailsElement>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const portal = getPortalNavigation(pathname);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setAuthChecked(true);
      return;
    }
    const supabase = createClient();
    let active = true;

    const loadAuthAndRole = async (nextUserId: string | null, email: string | null) => {
      if (!active) return;
      if (!nextUserId) {
        setIsSignedIn(false);
        setUserId(null);
        setUserRole(null);
        setUserEmail(null);
        setAuthChecked(true);
        return;
      }
      setIsSignedIn(true);
      setUserId(nextUserId);
      setUserEmail(email);
      const { data: profileData } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", nextUserId)
        .maybeSingle();
      if (!active) return;
      setUserRole(profileData?.role || "customer");
      setAuthChecked(true);
    };

    void supabase.auth.getUser().then(({ data }) => {
      void loadAuthAndRole(data.user?.id ?? null, data.user?.email ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void loadAuthAndRole(session?.user?.id ?? null, session?.user?.email ?? null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [pathname]);

  useEffect(() => {
    if (portalsMenuRef.current) {
      portalsMenuRef.current.open = false;
    }
    setMobileOpen(false);
  }, [pathname]);

  if (pathname.startsWith("/auth")) return null;

  const isActive = (href: string) =>
    !href.includes("#") && href === pathname;

  const signOut = async () => {
    setSigningOut(true);
    setSignOutError(null);
    try {
      await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
      const { error } = await createClient().auth.signOut();
      if (error) {
        setSignOutError(`Unable to sign out: ${error.message}`);
        return;
      }
      setIsSignedIn(false);
      setMobileOpen(false);
      router.replace("/auth");
      router.refresh();
    } catch (error) {
      setSignOutError(
        error instanceof Error ? `Unable to sign out: ${error.message}` : "Unable to sign out."
      );
    } finally {
      setSigningOut(false);
    }
  };

  const showAuthenticatedActions = Boolean(portal) || isSignedIn;
  const primaryPortal = getDefaultPortalForRole(userRole);
  const visiblePortalLinks = PORTAL_LINKS.filter((link) =>
    userRole ? link.roles.includes(userRole) : link.roles.includes("customer"),
  );

  const navigationLinks = portal?.links || PUBLIC_LINKS;

  return (
    <header className={`fixed inset-x-0 top-0 z-50 border-b bg-[#06070a]/90 backdrop-blur-xl ${
      portal ? "border-white/15" : "border-white/10"
    }`}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href={portal?.home || "/home"} className="group flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-purple-600 via-blue-600 to-amber-500 p-[1px]">
            <div className="flex h-full w-full items-center justify-center rounded-[11px] bg-[#06070a]">
              <Film className="h-4 w-4 text-amber-400 transition-transform group-hover:scale-110" />
            </div>
          </div>
          <div>
            <span className="text-lg font-bold tracking-wider text-white">
              SURPRI<span className="text-amber-400">ZO</span>
            </span>
            <span className={`hidden sm:block -mt-1 text-[10px] uppercase tracking-[0.18em] ${
              portal?.accent === "amber"
                ? "text-amber-300"
                : portal?.accent === "blue"
                  ? "text-blue-300"
                  : portal?.accent === "purple"
                    ? "text-purple-300"
                    : "text-slate-400"
            }`}>
              {portal?.label || "Big Screen Moments"}
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
          {navigationLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive(link.href) ? "page" : undefined}
              className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
                isActive(link.href) ? activeLinkClass : idleLinkClass
              }`}
            >
              {link.label}
            </Link>
          ))}
          {!portal && (
            <details ref={portalsMenuRef} className="relative">
              <summary className="flex cursor-pointer list-none items-center gap-1 rounded-lg px-3.5 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/5 hover:text-white">
                Portals <ChevronDown className="h-4 w-4" />
              </summary>
              <div className="absolute right-0 mt-2 min-w-48 rounded-xl border border-white/10 bg-[#0b0f1c] p-1.5 shadow-xl">
                {visiblePortalLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => {
                      if (portalsMenuRef.current) portalsMenuRef.current.open = false;
                    }}
                    className="block rounded-lg px-3 py-2.5 text-sm text-slate-300 transition hover:bg-white/10 hover:text-white"
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            </details>
          )}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          {showAuthenticatedActions ? (
            <>
              {!portal ? (
                <Link
                  href={primaryPortal.href}
                  className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/5 hover:text-white"
                >
                  <LayoutDashboard className="h-4 w-4 text-purple-300" />
                  {primaryPortal.label}
                </Link>
              ) : portal.accent === "purple" ? (
                <Link
                  href="/studio"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-purple-500/25 transition hover:from-purple-500 hover:to-blue-500"
                >
                  <Sparkles className="h-4 w-4 text-amber-300" />
                  Create Surprise
                </Link>
              ) : (
                <Link
                  href="/home"
                  className="rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/5 hover:text-white"
                >
                  Public Site
                </Link>
              )}
              <NotificationBell userId={userId} />
              {userEmail && (
                <div className="hidden xl:flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs">
                  <span className="max-w-[140px] truncate text-slate-300" title={userEmail}>
                    {userEmail}
                  </span>
                  {userRole && (
                    <span className="rounded-md bg-purple-500/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-purple-200">
                      {userRole.replace("_", " ")}
                    </span>
                  )}
                </div>
              )}
              <button
                type="button"
                onClick={() => void signOut()}
                disabled={signingOut}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/10 disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" />
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </>
          ) : (
            <>
              {authChecked && (
                <Link
                  href="/auth"
                  className="rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/5 hover:text-white"
                >
                  Sign In / Sign Up
                </Link>
              )}
              <Link
                href="/studio"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-purple-500/25 transition hover:from-purple-500 hover:to-blue-500"
              >
                <Sparkles className="h-4 w-4 text-amber-300" />
                Create Surprise
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((open) => !open)}
          className="rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {signOutError && (
        <p role="alert" className="border-t border-rose-400/20 bg-rose-500/10 px-4 py-2 text-center text-xs text-rose-200">
          {signOutError}
        </p>
      )}

      {mobileOpen && (
        <div className="space-y-2 border-t border-white/10 bg-[#0b0f1c]/95 px-4 py-4 backdrop-blur-xl lg:hidden">
          {navigationLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              aria-current={isActive(link.href) ? "page" : undefined}
              className={`block rounded-lg px-3.5 py-2.5 text-sm font-medium ${
                isActive(link.href)
                  ? "border border-purple-500/30 bg-purple-600/20 text-white"
                  : "text-slate-300 hover:bg-white/5"
              }`}
            >
              {link.label}
            </Link>
          ))}
          {!portal && (
            <div className="border-t border-white/10 pt-2">
              <p className="px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Portals
              </p>
              {visiblePortalLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-lg px-3.5 py-2.5 text-sm text-slate-300 hover:bg-white/5 hover:text-white"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          )}
          <div className="flex flex-col gap-2 border-t border-white/10 pt-3">
            {showAuthenticatedActions ? (
              <>
                <Link
                  href={!portal ? primaryPortal.href : portal.accent === "purple" ? "/studio" : "/home"}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm font-medium text-slate-200"
                >
                  {!portal ? (
                    <><LayoutDashboard className="h-4 w-4 text-purple-300" /> {primaryPortal.label}</>
                  ) : portal.accent === "purple" ? (
                    <><Sparkles className="h-4 w-4 text-amber-300" /> Create Surprise</>
                  ) : "Public Site"}
                </Link>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  disabled={signingOut}
                  className="flex items-center justify-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm font-medium text-slate-200 disabled:opacity-50"
                >
                  <LogOut className="h-4 w-4" />
                  {signingOut ? "Signing out…" : "Sign out"}
                </button>
              </>
            ) : (
              <>
                {authChecked && (
                  <Link
                    href="/auth"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm font-medium text-slate-200"
                  >
                    <LayoutDashboard className="h-4 w-4" /> Sign In / Sign Up
                  </Link>
                )}
                <Link
                  href="/studio"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 px-4 py-2.5 text-sm font-semibold text-white"
                >
                  <Sparkles className="h-4 w-4 text-amber-300" /> Create a Surprise
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
