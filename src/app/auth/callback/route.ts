import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (!code) {
    return NextResponse.redirect(new URL("/auth?error=oauth-callback", request.url));
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) {
    return NextResponse.redirect(new URL("/auth?error=oauth-callback", request.url));
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profileError || !profile) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/auth?error=account-profile", request.url));
  }

  if (!["customer", "admin", "network"].includes(profile.role)) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/auth?error=unsupported-role", request.url));
  }

  const { error: activityError } = await supabase.rpc("record_user_activity", {
    p_event_type: "sign_in_succeeded",
    p_booking_reference: null,
    p_amount_inr: null,
  });

  if (activityError) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/auth?error=activity-log", request.url));
  }

  const destination =
    profile.role === "admin"
      ? "/admin"
      : profile.role === "network"
        ? "/network"
        : profile.role === "customer"
          ? "/dashboard"
          : "/auth?error=unsupported-role";

  return NextResponse.redirect(new URL(destination, request.url));
}
