import { redirect } from "next/navigation";
import { ReportsAnalyticsView } from "@/features/supervisor/components";
import { getServerSession } from "@/lib/serverAuth";
import { getSupervisorOverview } from "@/services/portalService";

export default async function SupervisorReportsPage() {
  const session = await getServerSession();
  if (!session || session.user.role !== "SUPERVISOR") {
    redirect("/login?next=/supervisor/reports");
  }

  const overview = await getSupervisorOverview(session.user.role);
  return <ReportsAnalyticsView overview={overview} />;
}
