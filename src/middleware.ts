import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";

function isSupabaseConfigured() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(url && key && !url.includes("your-project-id"));
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAuthPage = pathname === "/auth";
  const isAuthCallback = pathname.startsWith("/auth/callback");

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
    const authUrl = new URL("/auth?error=session-check", request.url);
    return NextResponse.redirect(authUrl);
  }

  if (isAuthPage) {
    return user
      ? NextResponse.redirect(new URL("/dashboard", request.url))
      : response;
  }

  return user ? response : NextResponse.redirect(new URL("/auth", request.url));
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
