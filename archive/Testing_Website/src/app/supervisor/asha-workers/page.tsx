import { redirect } from "next/navigation";
import { AshaWorkerMonitoringView } from "@/features/supervisor/components";
import { getServerSession } from "@/lib/serverAuth";
import { getSupervisorWorkers } from "@/services/portalService";

export default async function SupervisorAshaWorkersPage() {
  const session = await getServerSession();
  if (!session || session.user.role !== "SUPERVISOR") {
    redirect("/login?next=/supervisor/asha-workers");
  }

  const workers = await getSupervisorWorkers(session.user.role);
  return <AshaWorkerMonitoringView workers={workers} />;
}
