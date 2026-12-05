"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  KeyRound,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import HomePage from "@/app/page";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

type AuthMode = "login" | "register";
type AuthStep = "email" | "code";

const STAFF_GOOGLE_EMAILS = new Set(["admin123@gmail.com", "network123@gmail.com"]);

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("login");
  const [step, setStep] = useState<AuthStep>("email");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<{ type: "error" | "info"; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const error = params.get("error");
    const setup = params.get("setup");

    if (error === "oauth-callback") {
      setMessage({ type: "error", text: "Sign-in could not be completed. Please try again." });
    } else if (error === "account-profile") {
      setMessage({ type: "error", text: "Your account profile is unavailable. Please contact support." });
    } else if (error === "activity-log") {
      setMessage({ type: "error", text: "We could not verify your account activity. Please try again." });
    } else if (error === "unsupported-role") {
      setMessage({ type: "error", text: "This account does not have access to SURPRIZO." });
    } else if (error === "session-check") {
      setMessage({ type: "error", text: "Your sign-in session could not be verified. Please request a new code." });
    } else if (setup === "supabase") {
      setMessage({ type: "error", text: "Sign-in is temporarily unavailable while the account service is configured." });
    }
  }, []);

  const sendEmailCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (mode === "register" && !fullName.trim()) {
      setMessage({ type: "error", text: "Enter your name to create an account." });
      return;
    }
    if (!isSupabaseConfigured()) {
      setMessage({ type: "error", text: "Email sign-in is unavailable until Supabase is configured." });
      return;
    }
    if (mode === "login" && STAFF_GOOGLE_EMAILS.has(normalizedEmail)) {
      await signInWithGoogle(normalizedEmail);
      return;
    }

    setLoading(true);
    try {
      const { error } = await createClient().auth.signInWithOtp({
        email: normalizedEmail,
        options:
          mode === "register"
            ? { shouldCreateUser: true, data: { full_name: fullName.trim() } }
            : { shouldCreateUser: false },
      });

      if (error) {
        setMessage({ type: "error", text: "We could not send a sign-in code. Check the email and try again." });
        return;
      }

      setEmail(normalizedEmail);
      setCode("");
      setStep("code");
      setMessage({
        type: "info",
        text: `A one-time code has been sent to ${normalizedEmail}.`,
      });
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Unable to send a sign-in code.",
      });
    } finally {
      setLoading(false);
    }
  };

  const verifyEmailCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage(null);
    if (!/^\d{8}$/.test(code)) {
      setMessage({ type: "error", text: "Enter the 8-digit code from your email." });
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.verifyOtp({
        email,
        token: code,
        type: "email",
      });

      if (error) {
        setMessage({ type: "error", text: error.message });
        return;
      }
      if (!data.user) {
        setMessage({ type: "error", text: "We could not verify the account. Request a new code and try again." });
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profileError || !profile) {
        await supabase.auth.signOut();
        setMessage({
          type: "error",
          text: profileError?.message || "Your account profile is unavailable. Please contact support.",
        });
        return;
      }

      const destinations: Record<string, string> = {
        customer: "/dashboard",
        admin: "/admin",
        network: "/network",
      };
      const destination = destinations[profile.role];
      if (!destination) {
        await supabase.auth.signOut();
        setMessage({ type: "error", text: "This account role is not enabled. Please contact support." });
        return;
      }

      const { error: activityError } = await supabase.rpc("record_user_activity", {
        p_event_type: "sign_in_succeeded",
        p_booking_reference: null,
        p_amount_inr: null,
      });
      if (activityError) {
        await supabase.auth.signOut();
        setMessage({ type: "error", text: "Sign-in activity could not be recorded. Please try again." });
        return;
      }

      router.replace(destination);
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Unable to verify your sign-in code.",
      });
    } finally {
      setLoading(false);
    }
  };

  const signInWithGoogle = async (loginHint?: string) => {
    setMessage(null);
    if (!isSupabaseConfigured()) {
      setMessage({ type: "error", text: "Google sign-in is unavailable until Supabase is configured." });
      return;
    }

    setLoading(true);
    try {
      const { error } = await createClient().auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          ...(loginHint ? { queryParams: { login_hint: loginHint } } : {}),
        },
      });
      if (error) {
        setMessage({ type: "error", text: error.message });
        setLoading(false);
      }
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Unable to start Google sign-in.",
      });
      setLoading(false);
    }
  };

  const changeMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setStep("email");
    setCode("");
    setMessage(null);
  };

  const isStaffGoogleLogin = mode === "login" && STAFF_GOOGLE_EMAILS.has(email.trim().toLowerCase());

  const backToEmail = () => {
    setStep("email");
    setCode("");
    setMessage(null);
  };

  return (
    <div className="fixed inset-0 z-[60] isolate flex min-h-[100dvh] items-center justify-center overflow-hidden bg-[#050608] px-4 py-4 sm:px-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 overflow-hidden opacity-80 blur-[7px]">
          <HomePage />
        </div>
        <div className="absolute inset-0 bg-[#050608]/30" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(8,10,18,0.04)_0%,rgba(5,6,8,0.58)_80%)]" />
      </div>

      <section
        aria-labelledby="auth-title"
        className="relative z-10 my-auto max-h-[calc(100dvh-2rem)] w-full max-w-[440px] overflow-y-auto rounded-[30px] border border-white/15 bg-[#090b12]/90 p-6 shadow-[0_35px_120px_rgba(0,0,0,0.72)] backdrop-blur-2xl sm:p-8"
      >
        <div className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/70 to-transparent" />
        <div className="space-y-5">
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-purple-400/30 bg-gradient-to-br from-purple-500/20 to-blue-500/10 shadow-lg shadow-purple-950/30">
              <Sparkles className="h-5 w-5 text-amber-300" />
            </div>
            <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.3em] text-amber-200/80">
              SURPRIZO
            </p>
            <h1 id="auth-title" className="mt-1 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              {step === "code"
                ? "Check your inbox"
                : mode === "login"
                  ? "Welcome back"
                  : "Make a moment"}
            </h1>
            <p className="mx-auto mt-2 max-w-xs text-sm leading-5 text-slate-300">
              {step === "code"
                ? <>Enter the secure sign-in code we sent to <span className="text-white">{email}</span>.</>
                : mode === "login"
                  ? "Sign in to create unforgettable moments and manage your experiences."
                  : "Create your account to start making unforgettable moments."}
            </p>
          </div>

          {step === "email" && (
            <div className="grid grid-cols-2 rounded-xl border border-white/10 bg-black/30 p-1">
              <button
                type="button"
                onClick={() => changeMode("login")}
                aria-pressed={mode === "login"}
                className={`rounded-lg px-4 py-2.5 text-sm font-medium transition ${
                  mode === "login"
                    ? "bg-white/10 text-white shadow-sm"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => changeMode("register")}
                aria-pressed={mode === "register"}
                className={`rounded-lg px-4 py-2.5 text-sm font-medium transition ${
                  mode === "register"
                    ? "bg-white/10 text-white shadow-sm"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {message && (
            <div
              role={message.type === "error" ? "alert" : "status"}
              className={`rounded-xl border p-3.5 text-sm ${
                message.type === "error"
                  ? "border-rose-400/25 bg-rose-500/10 text-rose-100"
                  : "border-emerald-400/20 bg-emerald-500/10 text-emerald-100"
              }`}
            >
              {message.text}
            </div>
          )}

          {step === "email" ? (
            <>
              <form onSubmit={sendEmailCode} className="space-y-3">
                {mode === "register" && (
                  <div>
                    <label htmlFor="full-name" className="mb-2 block text-sm font-medium text-slate-200">
                      Your name
                    </label>
                    <input
                      id="full-name"
                      type="text"
                      autoComplete="name"
                      required
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      placeholder="How should we address you?"
                      className="w-full rounded-xl border border-white/15 bg-black/35 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-purple-400/70 focus:ring-4 focus:ring-purple-500/10"
                    />
                  </div>
                )}
                <div>
                  <label htmlFor="email" className="mb-2 block text-sm font-medium text-slate-200">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="email"
                      type="email"
                      autoComplete="email"
                      inputMode="email"
                      required
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-white/15 bg-black/35 py-3 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-purple-400/70 focus:ring-4 focus:ring-purple-500/10"
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-slate-400">
                    {isStaffGoogleLogin
                      ? "Continue securely with Google. Your staff role is checked after sign-in."
                      : "We&apos;ll email you a one-time code. No password needed."}
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={loading || !isSupabaseConfigured()}
                  className="group flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-950/40 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading
                    ? isStaffGoogleLogin
                      ? "Connecting to Google..."
                      : "Sending secure code..."
                    : isStaffGoogleLogin
                      ? "Continue with Google"
                      : "Continue with email"}
                  {!loading && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />}
                </button>
              </form>

              <div className="flex items-center gap-3 text-[10px] font-medium uppercase tracking-[0.2em] text-slate-500">
                <span className="h-px flex-1 bg-white/10" />
                <span>Or continue with</span>
                <span className="h-px flex-1 bg-white/10" />
              </div>

              <button
                type="button"
                onClick={() => signInWithGoogle()}
                disabled={loading || !isSupabaseConfigured()}
                className="flex w-full items-center justify-center gap-3 rounded-xl border border-white/15 bg-white px-4 py-3 text-sm font-semibold text-slate-900 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.74 7.18l7.73 6C44.43 38.05 46.98 31.95 46.98 24.55Z" />
                  <path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.9 23.9 0 0 0 0 21.56l7.98-6.19Z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
                </svg>
                {loading ? "Connecting..." : "Continue with Google"}
              </button>

              <p className="text-center text-xs leading-5 text-slate-400">
                Admin and Network access is determined by your account role after sign-in.
              </p>
            </>
          ) : (
            <form onSubmit={verifyEmailCode} className="space-y-3">
              <div>
                <label htmlFor="email-code" className="mb-2 block text-sm font-medium text-slate-200">
                  8-digit verification code
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="email-code"
                    type="text"
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    pattern="[0-9]{8}"
                    maxLength={8}
                    required
                    value={code}
                    onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 8))}
                    placeholder="00000000"
                    className="w-full rounded-xl border border-white/15 bg-black/35 py-3 pl-11 pr-4 text-center text-lg tracking-[0.45em] text-white outline-none transition placeholder:text-slate-600 focus:border-purple-400/70 focus:ring-4 focus:ring-purple-500/10"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading || code.length !== 8}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-950/40 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? "Verifying..." : "Verify and sign in"}
                {!loading && <Check className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={backToEmail}
                className="flex w-full items-center justify-center gap-2 py-2 text-sm text-slate-400 transition hover:text-white"
              >
                <ArrowLeft className="h-4 w-4" />
                Change email address
              </button>
            </form>
          )}

          <p className="flex items-center justify-center gap-2 border-t border-white/10 pt-4 text-center text-xs text-slate-400">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
            Secure access. Your role and data stay protected.
          </p>
        </div>
      </section>
    </div>
  );
}
