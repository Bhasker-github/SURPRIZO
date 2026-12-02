"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Mail, Lock, Sparkles, ShieldCheck, Network, UserRound } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  React.useEffect(() => {
    const error = new URLSearchParams(window.location.search).get("error");
    const setup = new URLSearchParams(window.location.search).get("setup");

    if (error === "oauth-callback") {
      setMessage("Sign-in could not be completed. Please try again.");
    } else if (error === "account-profile") {
      setMessage("Your account profile is unavailable. Please contact an administrator.");
    } else if (error === "activity-log") {
      setMessage("Sign-in activity could not be recorded. Please apply the Supabase role migration and try again.");
    } else if (error === "unsupported-role") {
      setMessage("This account role is not enabled. Please contact an administrator.");
    } else if (setup === "supabase") {
      setMessage("Secure staff pages require a configured Supabase project. Ask the administrator to finish setup.");
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    if (!isSupabaseConfigured()) {
      if (mode === "register" && password.length < 8) {
        setMessage("Use a password with at least 8 characters.");
        setLoading(false);
        return;
      }

      const demoEmail = email.trim().toLowerCase();
      localStorage.setItem(
        "surprizo_demo_user",
        JSON.stringify({ email: demoEmail, fullName: fullName || "Demo Customer", role: "customer" })
      );
      localStorage.setItem("surprizo_account_id", `demo:${demoEmail}`);
      setMessage("Signed in using Demo Mode (Supabase env vars not configured). Redirecting...");
      setTimeout(() => router.push("/dashboard"), 900);
      setLoading(false);
      return;
    }

    const supabase = createClient();
    if (mode === "register") {
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { full_name: fullName } },
      });
      if (error) setMessage(error.message);
      else setMessage("Account created as a Customer. Check your email to verify your account. Admin and Network roles are assigned by an administrator.");
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setMessage(error.message);
      } else if (!data.user) {
        setMessage("Sign-in did not return an account. Please try again.");
      } else {
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", data.user.id)
          .maybeSingle();

        if (profileError || !profile) {
          await supabase.auth.signOut();
          setMessage(profileError?.message || "Your account profile is missing. Please contact an administrator.");
        } else if (!["customer", "admin", "network"].includes(profile.role)) {
          await supabase.auth.signOut();
          setMessage("This account role is not enabled. Please contact an administrator.");
        } else {
          const { error: activityError } = await supabase.rpc("record_user_activity", {
            p_event_type: "sign_in_succeeded",
            p_booking_reference: null,
            p_amount_inr: null,
          });

          if (activityError) {
            await supabase.auth.signOut();
            setMessage("Sign-in activity could not be recorded. Please apply the Supabase role migration and try again.");
          } else {
            localStorage.setItem("surprizo_account_id", data.user.id);
            router.push(
              profile.role === "admin"
                ? "/admin"
                : profile.role === "network"
                  ? "/network"
                  : "/dashboard"
            );
          }
        }
      }
    }
    setLoading(false);
  };

  const handleGoogleLogin = async () => {
    if (!isSupabaseConfigured()) {
      setMessage("Google OAuth requires Supabase credentials in .env.local.");
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) setMessage(error.message);
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="glass-card-gold rounded-3xl p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-purple-600/20 border border-purple-500/40 flex items-center justify-center mx-auto">
            <Sparkles className="w-6 h-6 text-amber-400" />
          </div>
          <h1 className="text-2xl font-bold">
            {mode === "login" ? "Welcome Back to SURPRIZO" : "Create Your Account"}
          </h1>
          <p className="text-xs text-slate-400">
            Sign in to your account. New accounts start with customer access.
          </p>
        </div>

        {message && (
          <div className="p-3 rounded-xl bg-purple-500/15 border border-purple-500/30 text-xs text-purple-200">
            {message}
          </div>
        )}

        {!isSupabaseConfigured() && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-100">
            Demo sign-in only. Configure Supabase to enable real accounts and Admin/Network roles.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "register" && (
            <div>
              <label className="block text-xs text-slate-400 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Aarav Mehta"
                className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white"
              />
            </div>
          )}

          <div>
            <label className="block text-xs text-slate-400 mb-1">Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl font-semibold bg-gradient-to-r from-purple-600 to-blue-600 text-white text-sm"
          >
            {loading ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
          </button>
        </form>

        <button
          onClick={handleGoogleLogin}
          className="w-full py-2.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/15 text-white border border-white/15"
        >
          Continue with Google
        </button>

        <div className="text-center text-xs text-slate-400">
          {mode === "login" ? (
            <>
              New to SURPRIZO?{" "}
              <button onClick={() => setMode("register")} className="text-amber-400 font-semibold">
                Register
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button onClick={() => setMode("login")} className="text-amber-400 font-semibold">
                Sign In
              </button>
            </>
          )}
        </div>

        <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          Admin and Network roles are granted privately by an administrator
        </p>

        <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-4 text-center">
          <div className="space-y-1">
            <UserRound className="w-4 h-4 mx-auto text-blue-300" />
            <p className="text-[10px] font-semibold text-slate-200">Customer</p>
            <p className="text-[9px] text-slate-500">Own account</p>
          </div>
          <div className="space-y-1">
            <ShieldCheck className="w-4 h-4 mx-auto text-amber-300" />
            <p className="text-[10px] font-semibold text-slate-200">Admin</p>
            <p className="text-[9px] text-slate-500">Manage platform</p>
          </div>
          <div className="space-y-1">
            <Network className="w-4 h-4 mx-auto text-purple-300" />
            <p className="text-[10px] font-semibold text-slate-200">Network</p>
            <p className="text-[9px] text-slate-500">Activity monitor</p>
          </div>
        </div>
      </div>
    </div>
  );
}
