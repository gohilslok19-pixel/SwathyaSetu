import { redirect } from "next/navigation";
import { BroadcastAdvisoryView } from "@/features/supervisor/components";
import { getServerSession } from "@/lib/serverAuth";
import { getSupervisorBroadcasts } from "@/services/portalService";

export default async function SupervisorAdvisoriesPage() {
  const session = await getServerSession();
  if (!session || session.user.role !== "SUPERVISOR") {
    redirect("/login?next=/supervisor/advisories");
  }

  const advisories = await getSupervisorBroadcasts(session.user.role);
  return <BroadcastAdvisoryView initialAdvisories={advisories} />;
}
