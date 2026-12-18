import { redirect } from "next/navigation";
import { CoverageTargetsView } from "@/features/supervisor/components";
import { getServerSession } from "@/lib/serverAuth";
import { getSupervisorVillages } from "@/services/portalService";

export default async function SupervisorCoveragePage() {
  const session = await getServerSession();
  if (!session || session.user.role !== "SUPERVISOR") {
    redirect("/login?next=/supervisor/coverage");
  }

  const villages = await getSupervisorVillages(session.user.role);
  return <CoverageTargetsView villages={villages} />;
}
