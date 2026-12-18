import { redirect } from "next/navigation";
import { OutbreakResponseView } from "@/features/supervisor/components";
import { getServerSession } from "@/lib/serverAuth";
import { getSupervisorOutbreakCenter } from "@/services/portalService";

export default async function SupervisorOutbreakResponsePage() {
  const session = await getServerSession();
  if (!session || session.user.role !== "SUPERVISOR") {
    redirect("/login?next=/supervisor/outbreak-response");
  }

  const { alerts, tasks } = await getSupervisorOutbreakCenter(session.user.role);
  return <OutbreakResponseView initialAlerts={alerts} initialTasks={tasks} />;
}
