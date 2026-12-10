import DashboardClient from "./DashboardClient";
import { requireAccountRole } from "@/lib/auth/roles";

export default async function CustomerDashboardPage() {
  const { supabase, profile } = await requireAccountRole(["customer", "venue_partner"]);
  const { data: application, error } = await supabase
    .from("venue_partner_applications")
    .select("status, created_at, review_note")
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(`Unable to load theatre application status: ${error.message}`);
  }

  return (
    <DashboardClient
      accountId={profile.id}
      role={profile.role}
      application={application ? {
        status: application.status,
        createdAt: application.created_at,
        reviewNote: application.review_note,
      } : null}
    />
  );
}
