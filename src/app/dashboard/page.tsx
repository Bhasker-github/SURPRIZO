import DashboardClient from "./DashboardClient";
import { requireAccountRole } from "@/lib/auth/roles";

export default async function CustomerDashboardPage() {
  const { profile } = await requireAccountRole(["customer", "admin", "network", "venue_partner"]);
  return <DashboardClient accountId={profile.id} />;
}
