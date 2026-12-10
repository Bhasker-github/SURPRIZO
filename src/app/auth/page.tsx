"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Sparkles,
} from "lucide-react";
import HomePage from "@/app/home/HomePage";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

type AuthMode = "login" | "register";

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "info"; text: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [showResendVerification, setShowResendVerification] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const error = params.get("error");
    const setup = params.get("setup");

    if (error === "oauth-callback") {
      setMessage({ type: "error", text: "Sign-in could not be completed. Please try again." });
    } else if (setup === "supabase") {
      setMessage({ type: "error", text: "Sign-in is temporarily unavailable while the account service is configured." });
    }
  }, []);

  const authenticateWithPassword = async (event: FormEvent<HTMLFormElement>) => {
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

    setLoading(true);
    try {
      const supabase = createClient();
      if (mode === "login") {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: normalizedEmail,
            password,
            rememberMe,
          }),
        });
        const loginData = await res.json();
        if (!res.ok) {
          setShowResendVerification(res.status === 401);
          setMessage({ type: "error", text: loginData.error || "Email or password is incorrect. Please try again." });
          return;
        }
        setShowResendVerification(false);
        router.replace("/dashboard");
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: { data: { full_name: fullName.trim() } },
        });
        if (error) {
          setMessage({ type: "error", text: error.message });
          return;
        }
        if (!data.user) {
          setMessage({ type: "error", text: "Account creation did not complete. Please try again." });
          return;
        }
        if (!data.session) {
          setShowResendVerification(true);
          setMessage({
            type: "info",
            text: "Account created. Check your email for the confirmation link, then sign in with your password.",
          });
          return;
        }
        router.replace("/dashboard");
      }
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Unable to sign in. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  const signInWithGoogle = async () => {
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
    setPassword("");
    setMessage(null);
    setShowResendVerification(false);
  };

  const resendVerificationEmail = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) return;

    setLoading(true);
    try {
      const { error } = await createClient().auth.resend({
        type: "signup",
        email: normalizedEmail,
      });
      if (error) {
        setMessage({ type: "error", text: "Unable to resend the email right now. Please try again later." });
        return;
      }
      setMessage({
        type: "info",
        text: "If this address has an account awaiting verification, a confirmation email has been sent.",
      });
    } catch {
      setMessage({ type: "error", text: "Unable to resend the email right now. Please try again later." });
    } finally {
      setLoading(false);
    }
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
        className="hide-scrollbar relative z-10 my-auto max-h-[calc(100dvh-2rem)] w-full max-w-[440px] overflow-y-auto rounded-[30px] border border-white/15 bg-[#090b12]/90 p-6 shadow-[0_35px_120px_rgba(0,0,0,0.72)] backdrop-blur-2xl sm:p-8"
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
              {mode === "login" ? "Welcome back" : "Make a moment"}
            </h1>
            <p className="mx-auto mt-2 max-w-xs text-sm leading-5 text-slate-300">
              {mode === "login"
                ? "Sign in to create unforgettable moments and manage your experiences."
                : "Create your account to start making unforgettable moments."}
            </p>
          </div>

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
          {showResendVerification && mode === "login" && (
            <button
              type="button"
              onClick={() => void resendVerificationEmail()}
              disabled={loading}
              className="w-full rounded-xl border border-white/15 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-white/10 disabled:opacity-50"
            >
              Resend confirmation email
            </button>
          )}

          <>
              <form onSubmit={authenticateWithPassword} className="space-y-3">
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
                      onChange={(event) => {
                        setEmail(event.target.value);
                        setShowResendVerification(false);
                      }}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-white/15 bg-black/35 py-3 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-purple-400/70 focus:ring-4 focus:ring-purple-500/10"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="password" className="mb-2 block text-sm font-medium text-slate-200">
                    Password
                  </label>
                  <div className="relative">
                    <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={mode === "login" ? "current-password" : "new-password"}
                      minLength={6}
                      required
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-xl border border-white/15 bg-black/35 py-3 pl-11 pr-11 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-purple-400/70 focus:ring-4 focus:ring-purple-500/10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-white"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {mode === "register" && (
                    <p className="mt-1.5 text-xs text-slate-400">Use at least 6 characters.</p>
                  )}
                </div>
                {mode === "login" && (
                  <div className="flex items-center justify-between text-xs">
                    <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="rounded border-white/20 bg-black/40"
                      />
                      Remember me
                    </label>
                    <Link href="/auth/forgot-password" className="text-amber-300 hover:underline">
                      Forgot password?
                    </Link>
                  </div>
                )}
                <button
                  type="submit"
                  disabled={loading || !isSupabaseConfigured()}
                  className="group flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-950/40 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading
                    ? mode === "login"
                      ? "Signing in..."
                      : "Creating account..."
                    : mode === "login"
                      ? "Sign in"
                      : "Create account"}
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

              <div className="pt-1 text-center">
                <Link
                  href="/home"
                  className="text-xs font-medium text-slate-400 transition hover:text-amber-300"
                >
                  Explore SURPRIZO without signing in →
                </Link>
              </div>

          </>

        </div>
      </section>
    </div>
  );
}
