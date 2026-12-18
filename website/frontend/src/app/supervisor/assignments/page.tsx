import { DoctorAssignmentsView } from "@/features/supervisor/DoctorAssignmentsView";
import { getServerSession } from "@/lib/serverAuth";

export const metadata = {
  title: "Doctor Assignments | SwasthSetu Supervisor",
};

export default async function SupervisorAssignmentsPage() {
  const session = await getServerSession();
  const actorName = session?.user.fullName ?? "Sunita Deshmukh";
  return <DoctorAssignmentsView actorName={actorName} />;
}
