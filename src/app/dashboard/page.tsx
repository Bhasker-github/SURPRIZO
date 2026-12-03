import DashboardClient from "./DashboardClient";
import { requireAccountRole } from "@/lib/auth/roles";

export default async function CustomerDashboardPage() {
  const { profile } = await requireAccountRole(["customer"]);
  return <DashboardClient accountId={profile.id} />;
}
