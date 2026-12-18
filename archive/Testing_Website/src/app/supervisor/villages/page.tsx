import { redirect } from "next/navigation";
import { VillageMonitoringView } from "@/features/supervisor/components";
import { getServerSession } from "@/lib/serverAuth";
import { getSupervisorVillages } from "@/services/portalService";

export default async function SupervisorVillagesPage() {
  const session = await getServerSession();
  if (!session || session.user.role !== "SUPERVISOR") {
    redirect("/login?next=/supervisor/villages");
  }

  const villages = await getSupervisorVillages(session.user.role);
  return <VillageMonitoringView villages={villages} />;
}
