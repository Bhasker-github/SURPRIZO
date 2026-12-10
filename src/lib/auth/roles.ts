import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/client";

export type AccountRole = "customer" | "admin" | "network" | "venue_partner";

export interface AuthenticatedProfile {
  id: string;
  email: string;
  fullName: string | null;
  role: AccountRole;
}

export async function getAuthenticatedProfile(): Promise<{
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
  profile: AuthenticatedProfile | null;
}> {
  const supabase = await createServerSupabaseClient();
  if (!isSupabaseConfigured()) {
    return { supabase, profile: null };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError?.name === "AuthSessionMissingError") {
    return { supabase, profile: null };
  }

  if (userError) {
    throw new Error(`Unable to verify the current user: ${userError.message}`);
  }

  if (!user) {
    return { supabase, profile: null };
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    throw new Error(`Unable to load the account profile: ${error.message}`);
  }

  if (
    !data ||
    !["customer", "admin", "network", "venue_partner"].includes(data.role)
  ) {
    return { supabase, profile: null };
  }

  return {
    supabase,
    profile: {
      id: data.id,
      email: data.email || user.email || "",
      fullName: data.full_name,
      role: data.role as AccountRole,
    },
  };
}

export async function requireAccountRole(
  allowedRoles: AccountRole[]
): Promise<{
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
  profile: AuthenticatedProfile;
}> {
  if (!isSupabaseConfigured()) {
    redirect("/auth?setup=supabase");
  }

  const { supabase, profile } = await getAuthenticatedProfile();
  if (!profile) {
    redirect("/auth");
  }

  if (!allowedRoles.includes(profile.role)) {
    if (profile.role === "admin") redirect("/admin");
    if (profile.role === "network") redirect("/network");
    if (profile.role === "customer" || profile.role === "venue_partner") redirect("/dashboard");
    redirect("/auth?error=unsupported-role");
  }

  return { supabase, profile };
}
