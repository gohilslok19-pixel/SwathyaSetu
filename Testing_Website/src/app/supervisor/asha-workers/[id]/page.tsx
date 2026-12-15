import { notFound, redirect } from "next/navigation";
import { AshaWorkerDetailView } from "@/features/supervisor/components";
import { getServerSession } from "@/lib/serverAuth";
import { getSupervisorWorkerById } from "@/services/portalService";

export default async function SupervisorAshaWorkerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession();
  if (!session || session.user.role !== "SUPERVISOR") {
    redirect("/login?next=/supervisor/asha-workers");
  }

  const { id } = await params;
  const worker = await getSupervisorWorkerById(session.user.role, id);
  if (!worker) {
    notFound();
  }

  return <AshaWorkerDetailView worker={worker} supervisorName={session.user.fullName} />;
}
