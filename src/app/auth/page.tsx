"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  KeyRound,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

type AuthMode = "login" | "register";

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("login");
  const [step, setStep] = useState<"phone" | "otp" | "staff-email" | "staff-otp">("phone");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [otp, setOtp] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const signInWithGoogle = async () => {
    setMessage(null);
    if (!isSupabaseConfigured()) {
      setMessage("Google sign-in is unavailable until Supabase is configured.");
      return;
    }

    setLoading(true);
    try {
      const { error } = await createClient().auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        setMessage(error.message);
        setLoading(false);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to start Google sign-in.");
      setLoading(false);
    }
  };

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const error = params.get("error");
    const setup = params.get("setup");

    if (error === "oauth-callback") {
      setMessage("Sign-in could not be completed. Please try again.");
    } else if (error === "account-profile") {
      setMessage("Your account profile is unavailable. Please contact an administrator.");
    } else if (error === "activity-log") {
      setMessage("Sign-in activity could not be recorded. Please apply the Supabase role migration and try again.");
    } else if (error === "unsupported-role") {
      setMessage("This account role is not enabled. Please contact an administrator.");
    } else if (error === "session-check") {
      setMessage("Your sign-in session could not be verified. Please request a new code.");
    } else if (setup === "supabase") {
      setMessage("Phone sign-in requires a configured Supabase project and SMS provider.");
    }
  }, []);

  const sendOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);

    const normalizedPhone = phone.trim().replace(/[\s()-]/g, "");
    if (!/^\+[1-9]\d{7,14}$/.test(normalizedPhone)) {
      setMessage("Enter a valid phone number in international format, including the + country code.");
      return;
    }
    if (mode === "register" && !fullName.trim()) {
      setMessage("Enter your full name to create an account.");
      return;
    }
    if (!isSupabaseConfigured()) {
      setMessage("Phone OTP is unavailable until Supabase and an SMS provider are configured.");
      return;
    }

    setLoading(true);
    try {
      const { error } = await createClient().auth.signInWithOtp({
        phone: normalizedPhone,
        options: {
          shouldCreateUser: mode === "register",
          data: mode === "register" ? { full_name: fullName.trim() } : undefined,
        },
      });

      if (error) {
        setMessage(error.message);
      } else {
        setPhone(normalizedPhone);
        setStep("otp");
        setMessage(`A verification code was sent to ${normalizedPhone}.`);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to send a verification code.");
    } finally {
      setLoading(false);
    }
  };

  const sendStaffEmailOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setMessage("Enter a valid staff email address.");
      return;
    }
    if (!isSupabaseConfigured()) {
      setMessage("Staff email sign-in is unavailable until Supabase is configured.");
      return;
    }

    setLoading(true);
    try {
      const { error } = await createClient().auth.signInWithOtp({
        email: normalizedEmail,
        options: { shouldCreateUser: false },
      });

      if (error) {
        setMessage("Unable to send a code. Check the email and try again.");
      } else {
        setEmail(normalizedEmail);
        setStep("staff-otp");
        setMessage(`A verification code was sent to ${normalizedEmail}.`);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to send a verification code.");
    } finally {
      setLoading(false);
    }
  };

  const verifyStaffEmailOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);
    if (!/^\d{6}$/.test(otp.trim())) {
      setMessage("Enter the 6-digit verification code.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.verifyOtp({
        email,
        token: otp.trim(),
        type: "email",
      });

      if (error) {
        setMessage(error.message);
        return;
      }
      if (!data.user) {
        setMessage("Verification did not return an account. Please request a new code.");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profileError || !profile) {
        await supabase.auth.signOut();
        setMessage(profileError?.message || "Your account profile is missing. Contact an administrator.");
        return;
      }
      if (profile.role !== "admin" && profile.role !== "network") {
        await supabase.auth.signOut();
        setMessage("This email is not assigned an Admin or Network role.");
        return;
      }

      const { error: activityError } = await supabase.rpc("record_user_activity", {
        p_event_type: "sign_in_succeeded",
        p_booking_reference: null,
        p_amount_inr: null,
      });
      if (activityError) {
        await supabase.auth.signOut();
        setMessage("Sign-in activity could not be recorded. Please try again.");
        return;
      }

      router.replace(profile.role === "admin" ? "/admin" : "/network");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to verify the code.");
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);
    if (!/^\d{6}$/.test(otp.trim())) {
      setMessage("Enter the 6-digit verification code.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.verifyOtp({
        phone,
        token: otp.trim(),
        type: "sms",
      });

      if (error) {
        setMessage(error.message);
        return;
      }
      if (!data.user) {
        setMessage("Verification did not return an account. Please request a new code.");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profileError || !profile) {
        await supabase.auth.signOut();
        setMessage(profileError?.message || "Your account profile is missing. Apply the Supabase schema and try again.");
        return;
      }
      if (!["customer", "admin", "network"].includes(profile.role)) {
        await supabase.auth.signOut();
        setMessage("This account role is not enabled. Please contact an administrator.");
        return;
      }

      const { error: activityError } = await supabase.rpc("record_user_activity", {
        p_event_type: "sign_in_succeeded",
        p_booking_reference: null,
        p_amount_inr: null,
      });
      if (activityError) {
        await supabase.auth.signOut();
        setMessage("Sign-in activity could not be recorded. Apply the Supabase role migration and try again.");
        return;
      }

      router.replace(
        profile.role === "admin"
          ? "/admin"
          : profile.role === "network"
            ? "/network"
            : "/dashboard"
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to verify the code.");
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setStep("phone");
    setOtp("");
    setMessage(null);
  };

  return (
    <div className="relative isolate flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden bg-[#050608] px-4 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute -left-32 top-12 h-80 w-80 rounded-full bg-purple-700/25 blur-[100px]" />
        <div className="absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-blue-700/20 blur-[120px]" />
        <div className="absolute left-1/2 top-1/2 h-[34rem] w-[34rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-500/5 blur-[110px]" />
        <div className="absolute left-[max(2rem,calc(50%-34rem))] top-1/2 hidden -translate-y-1/2 -rotate-6 rounded-3xl border border-white/10 bg-white/[0.04] p-5 text-slate-400 opacity-60 blur-[2px] lg:block">
          <p className="text-[10px] uppercase tracking-[0.25em] text-amber-300">Your story</p>
          <p className="mt-2 text-lg font-semibold text-white">On the big screen</p>
          <div className="mt-4 h-24 w-48 rounded-2xl bg-gradient-to-br from-purple-500/30 to-blue-500/20" />
        </div>
        <div className="absolute right-[max(2rem,calc(50%-34rem))] top-1/2 hidden translate-y-8 rotate-6 rounded-3xl border border-white/10 bg-white/[0.04] p-5 text-slate-400 opacity-60 blur-[2px] lg:block">
          <p className="text-[10px] uppercase tracking-[0.25em] text-purple-300">SURPRIZO experiences</p>
          <div className="mt-3 flex gap-2">
            <span className="h-20 w-20 rounded-2xl bg-amber-400/10" />
            <span className="h-20 w-20 rounded-2xl bg-blue-400/10" />
          </div>
          <p className="mt-3 text-xs">Create a moment they will remember.</p>
        </div>
      </div>

      <section className="relative z-10 w-full max-w-md rounded-3xl border border-white/15 bg-[#090b12]/90 p-7 shadow-[0_30px_100px_rgba(0,0,0,0.65)] backdrop-blur-2xl sm:p-9">
        <div className="space-y-6">
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-purple-500/40 bg-purple-600/20">
              <Sparkles className="h-6 w-6 text-amber-400" />
            </div>
            <h1 className="mt-4 text-2xl font-bold">
              {mode === "login" ? "Welcome Back to SURPRIZO" : "Create Your Account"}
            </h1>
            <p className="mt-2 text-xs text-slate-400">
              {step === "phone" &&
                "Continue securely with a one-time code sent to your phone."}
              {step === "otp" && `Enter the verification code sent to ${phone}.`}
              {step === "staff-email" && "Admin and Network accounts can sign in with their staff email."}
              {step === "staff-otp" && `Enter the verification code sent to ${email}.`}
            </p>
          </div>

          <div className="flex rounded-xl border border-white/10 bg-black/30 p-1">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium ${mode === "login" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"}`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode("register")}
              className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium ${mode === "register" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"}`}
            >
              Sign Up
            </button>
          </div>

          {message && (
            <div
              role="status"
              className="rounded-xl border border-purple-500/30 bg-purple-500/15 p-3 text-xs text-purple-100"
            >
              {message}
            </div>
          )}

          {!isSupabaseConfigured() && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-100">
              Add Supabase project credentials to enable sign-in. Phone sign-in also requires an SMS provider.
            </div>
          )}

          {step === "phone" ? (
            <>
              <button
                type="button"
                onClick={signInWithGoogle}
                disabled={loading || !isSupabaseConfigured()}
                className="flex w-full items-center justify-center gap-3 rounded-xl border border-white/15 bg-white py-3 text-sm font-semibold text-slate-900 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.74 7.18l7.73 6C44.43 38.05 46.98 31.95 46.98 24.55Z" />
                  <path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.9 23.9 0 0 0 0 21.56l7.98-6.19Z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
                </svg>
                {loading ? "Connecting..." : "Continue with Google"}
              </button>
              <div className="flex items-center gap-3 text-[10px] uppercase tracking-[0.2em] text-slate-500">
                <span className="h-px flex-1 bg-white/10" />
                <span>Or continue with phone</span>
                <span className="h-px flex-1 bg-white/10" />
              </div>
              <form onSubmit={sendOtp} className="space-y-4">
                {mode === "register" && (
                  <div>
                    <label htmlFor="full-name" className="mb-1 block text-xs text-slate-300">
                      Full name
                    </label>
                    <input
                      id="full-name"
                      type="text"
                      autoComplete="name"
                      required
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      placeholder="Aarav Mehta"
                      className="w-full rounded-xl border border-white/15 bg-black/40 px-4 py-3 text-sm text-white outline-none focus:border-purple-400"
                    />
                  </div>
                )}
                <div>
                  <label htmlFor="phone" className="mb-1 block text-xs text-slate-300">
                    Phone number
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                    <input
                      id="phone"
                      type="tel"
                      autoComplete="tel"
                      inputMode="tel"
                      required
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      placeholder="+91 9876543210"
                      className="w-full rounded-xl border border-white/15 bg-black/40 py-3 pl-10 pr-4 text-sm text-white outline-none focus:border-purple-400"
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Include the + country code, for example +91 for India.
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={loading || !isSupabaseConfigured()}
                  className="w-full rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 py-3 text-sm font-semibold text-white transition hover:from-purple-500 hover:to-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? "Sending code..." : "Send OTP"}
                </button>
              </form>
              {mode === "login" && (
                <button
                  type="button"
                  onClick={() => {
                    setStep("staff-email");
                    setMessage(null);
                  }}
                  className="flex w-full items-center justify-center gap-2 py-2 text-xs text-slate-400 hover:text-white"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Admin / Network sign in with email
                </button>
              )}
            </>
          ) : step === "staff-email" ? (
            <form onSubmit={sendStaffEmailOtp} className="space-y-4">
              <div>
                <label htmlFor="staff-email" className="mb-1 block text-xs text-slate-300">
                  Staff email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                  <input
                    id="staff-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="name@company.com"
                    className="w-full rounded-xl border border-white/15 bg-black/40 py-3 pl-10 pr-4 text-sm text-white outline-none focus:border-purple-400"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading || !isSupabaseConfigured()}
                className="w-full rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 py-3 text-sm font-semibold text-white transition hover:from-purple-500 hover:to-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? "Sending code..." : "Send staff sign-in code"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep("phone");
                  setMessage(null);
                }}
                className="flex w-full items-center justify-center gap-2 py-2 text-xs text-slate-400 hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to phone sign-in
              </button>
            </form>
          ) : (
            <form onSubmit={step === "staff-otp" ? verifyStaffEmailOtp : verifyOtp} className="space-y-4">
              <div>
                <label htmlFor="otp" className="mb-1 block text-xs text-slate-300">
                  6-digit verification code
                </label>
                <div className="relative">
                  <KeyRound className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                  <input
                    id="otp"
                    type="text"
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    value={otp}
                    onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="123456"
                    className="w-full rounded-xl border border-white/15 bg-black/40 py-3 pl-10 pr-4 text-center text-lg tracking-[0.4em] text-white outline-none focus:border-purple-400"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading || otp.length !== 6}
                className="w-full rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 py-3 text-sm font-semibold text-white transition hover:from-purple-500 hover:to-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? "Verifying..." : "Verify & Continue"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep(step === "staff-otp" ? "staff-email" : "phone");
                  setOtp("");
                  setMessage(null);
                }}
                className="flex w-full items-center justify-center gap-2 py-2 text-xs text-slate-400 hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {step === "staff-otp" ? "Change staff email" : "Change phone number"}
              </button>
            </form>
          )}

          <p className="flex items-center justify-center gap-1.5 border-t border-white/10 pt-4 text-center text-[11px] text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            New accounts start as Customers. Admin and Network roles are assigned privately.
          </p>
        </div>
      </section>
    </div>
  );
}
