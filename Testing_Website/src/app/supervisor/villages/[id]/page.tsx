import { notFound, redirect } from "next/navigation";
import { VillageDetailView } from "@/features/supervisor/components";
import { getServerSession } from "@/lib/serverAuth";
import { getSupervisorVillageById } from "@/services/portalService";

export default async function SupervisorVillageDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession();
  if (!session || session.user.role !== "SUPERVISOR") {
    redirect("/login?next=/supervisor/villages");
  }

  const { id } = await params;
  const village = await getSupervisorVillageById(session.user.role, id);
  if (!village) {
    notFound();
  }

  return <VillageDetailView village={village} />;
}
