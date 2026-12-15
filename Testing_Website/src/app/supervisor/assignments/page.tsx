import { redirect } from "next/navigation";
import { DoctorAssignmentView } from "@/features/supervisor/components";
import { getServerSession } from "@/lib/serverAuth";
import { getSupervisorAssignments, getSupervisorVillages } from "@/services/portalService";

export default async function SupervisorAssignmentsPage() {
  const session = await getServerSession();
  if (!session || session.user.role !== "SUPERVISOR") {
    redirect("/login?next=/supervisor/assignments");
  }

  const [assignments, villages] = await Promise.all([
    getSupervisorAssignments(session.user.role),
    getSupervisorVillages(session.user.role),
  ]);
  return <DoctorAssignmentView initialAssignments={assignments} villages={villages} />;
}
