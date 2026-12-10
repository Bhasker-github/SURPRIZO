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

  const { error: activityError } = await supabase.rpc("record_user_activity", {
    p_event_type: "sign_in_succeeded",
    p_booking_reference: null,
    p_amount_inr: null,
  });
  if (activityError) {
    console.error("OAuth sign-in succeeded, but network activity was not recorded.", activityError);
  }

  return NextResponse.redirect(new URL("/dashboard", request.url));
}
