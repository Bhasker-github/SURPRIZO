import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";

type AccountRole = "customer" | "admin" | "network" | "venue_partner";

function isAccountRole(role: unknown): role is AccountRole {
  return ["customer", "admin", "network", "venue_partner"].some((allowedRole) => allowedRole === role);
}

function isSupabaseConfigured() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(url && key && !url.includes("your-project-id"));
}

function roleLandingPage(role: AccountRole) {
  if (role === "admin") return "/admin";
  if (role === "network" || role === "venue_partner") return "/network";
  return "/dashboard";
}

function redirectWithCookies(
  request: NextRequest,
  response: NextResponse,
  path: string
) {
  const redirectResponse = NextResponse.redirect(new URL(path, request.url));
  response.cookies.getAll().forEach((cookie) => redirectResponse.cookies.set(cookie));
  return redirectResponse;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAuthPage = pathname === "/auth";
  const isAuthCallback = pathname.startsWith("/auth/callback");
  const isAdminPage = pathname === "/admin" || pathname.startsWith("/admin/");
  const isNetworkPage = pathname === "/network" || pathname.startsWith("/network/");
  const isDashboardPage = pathname === "/dashboard" || pathname.startsWith("/dashboard/");

  if (isAuthCallback) {
    return NextResponse.next();
  }

  if (!isSupabaseConfigured()) {
    return isAuthPage
      ? NextResponse.next()
      : NextResponse.redirect(new URL("/auth?setup=supabase", request.url));
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(
          cookiesToSet: Array<{
            name: string;
            value: string;
            options?: Parameters<typeof response.cookies.set>[2];
          }>
        ) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) {
    if (isAuthPage) {
      return response;
    }
    return redirectWithCookies(request, response, "/auth?error=session-check");
  }

  if (!user) {
    return isAuthPage
      ? response
      : redirectWithCookies(request, response, "/auth");
  }

  if (isDashboardPage || (!isAuthPage && !isAdminPage && !isNetworkPage)) {
    return response;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile || !isAccountRole(profile.role)) {
    return isAuthPage
      ? response
      : redirectWithCookies(request, response, "/auth?error=account-profile");
  }

  const role = profile.role;
  if (isAuthPage) {
    return redirectWithCookies(request, response, roleLandingPage(role));
  }

  if (isAdminPage && role !== "admin") {
    return redirectWithCookies(request, response, roleLandingPage(role));
  }

  if (isNetworkPage && !["network", "venue_partner", "admin"].includes(role)) {
    return redirectWithCookies(request, response, roleLandingPage(role));
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
