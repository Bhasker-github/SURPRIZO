import DashboardClient from "./DashboardClient";
import { requireAccountRole } from "@/lib/auth/roles";
import { isSupabaseConfigured } from "@/lib/supabase/client";

export default async function CustomerDashboardPage() {
  if (!isSupabaseConfigured()) {
    return <DashboardClient accountId={null} />;
  }

  const { profile } = await requireAccountRole(["customer"]);
  return <DashboardClient accountId={profile.id} />;
}
