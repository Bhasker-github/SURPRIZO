import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { extractRequestContext, writeAuditLog } from "@/lib/security/audit";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  rememberMe: z.boolean().optional().default(false),
});

export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Authentication service is not configured." },
      { status: 503 }
    );
  }

  const { ipAddress, userAgent, deviceDetails } = extractRequestContext(req);
  const supabase = await createServerSupabaseClient();

  let rateLimited = false;
  const { data: withinDbLimit, error: dbLimitError } = await supabase.rpc(
    "consume_login_rate_limit",
    { p_ip_address: ipAddress, p_max_attempts: 15, p_window_seconds: 60 }
  );
  if (!dbLimitError && typeof withinDbLimit === "boolean") {
    rateLimited = !withinDbLimit;
  } else {
    const rl = checkRateLimit(`surprizo-login:${ipAddress}`, 15, 60_000);
    rateLimited = !rl.allowed;
  }

  if (rateLimited) {
    return NextResponse.json(
      { error: "Too many sign-in attempts. Please wait 1 minute." },
      { status: 429 }
    );
  }

  const parsed = loginSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Valid email and password are required." }, { status: 400 });
  }

  const email = parsed.data.email.trim().toLowerCase();

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    await writeAuditLog({
      req,
      userId: null,
      actorEmail: email,
      action: "FAILED_LOGIN",
      moduleName: "Authentication",
      newValue: { reason: error?.message || "Invalid credentials" },
    });

    return NextResponse.json(
      { error: "Email or password is incorrect. Please try again." },
      { status: 401 }
    );
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, role, locked_until, status")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Unable to load authenticated login profile.", profileError);
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      console.error("Unable to clear the session after a profile lookup failure.", signOutError);
    }
    return NextResponse.json(
      { error: "Account service is temporarily unavailable. Please try again." },
      { status: 503 }
    );
  }

  if (!profile) {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      console.error("Unable to clear the session for an account without a profile.", signOutError);
    }
    return NextResponse.json(
      { error: "Your account profile is not ready yet. Please try again or contact support." },
      { status: 409 }
    );
  }

  if (profile.locked_until && new Date(profile.locked_until) > new Date()) {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      console.error("Unable to clear the session for a locked account.", signOutError);
    }
    await writeAuditLog({
      req,
      userId: profile.id,
      actorEmail: email,
      action: "FAILED_LOGIN",
      moduleName: "Authentication",
      newValue: { reason: "Account locked" },
    });
    return NextResponse.json(
      { error: "Account temporarily locked due to repeated failed attempts." },
      { status: 423 }
    );
  }

  if (profile.status === "inactive") {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      console.error("Unable to clear the session for a deactivated account.", signOutError);
    }
    return NextResponse.json({ error: "Account is deactivated." }, { status: 403 });
  }

  const { error: loginUpdateError } = await supabase
    .from("profiles")
    .update({
      failed_login_attempts: 0,
      locked_until: null,
      last_login_at: new Date().toISOString(),
    })
    .eq("id", data.user.id);
  if (loginUpdateError) {
    console.error("Unable to update successful login metadata.", loginUpdateError);
  }

  const { error: activityError } = await supabase.rpc("record_user_activity", {
    p_event_type: "sign_in_succeeded",
    p_booking_reference: null,
    p_amount_inr: null,
  });
  if (activityError) {
    console.error("Login succeeded, but network activity was not recorded.", activityError);
  }

  const sessionToken = crypto.randomBytes(32).toString("hex");
  const sessionTokenHash = crypto.createHash("sha256").update(sessionToken).digest("hex");
  const ttlDays = parsed.data.rememberMe ? 30 : 1;

  try {
    await supabase.from("user_sessions").insert({
      user_id: data.user.id,
      session_token_hash: sessionTokenHash,
      ip_address: ipAddress,
      device_name: deviceDetails,
      browser_info: userAgent,
      remember_me: parsed.data.rememberMe,
      expires_at: new Date(Date.now() + ttlDays * 86_400_000).toISOString(),
    });
  } catch {
    // Non-blocking if enterprise_upgrade.sql hasn't been applied yet
  }

  await writeAuditLog({
    req,
    userId: data.user.id,
    actorEmail: email,
    action: "LOGIN",
    moduleName: "Authentication",
    newValue: { rememberMe: parsed.data.rememberMe },
  });

  const response = NextResponse.json({
    authenticated: true,
    userId: data.user.id,
    role: profile?.role || "customer",
  });

  response.cookies.set("surprizo_session_id", sessionTokenHash, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ttlDays * 86_400,
  });

  return response;
}
