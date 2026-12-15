import { redirect } from "next/navigation";
import { SupervisorOverviewView } from "@/features/supervisor/components";
import { getServerSession } from "@/lib/serverAuth";
import { getSupervisorOverview } from "@/services/portalService";

export default async function SupervisorDashboardPage() {
  const session = await getServerSession();
  if (!session || session.user.role !== "SUPERVISOR") {
    redirect("/login?next=/supervisor");
  }

  const data = await getSupervisorOverview(session.user.role);
  return <SupervisorOverviewView supervisorName={session.user.fullName} data={data} />;
}
