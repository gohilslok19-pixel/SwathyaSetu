import { AdvisoriesOperationsView } from "@/features/supervisor/AdvisoriesOperationsView";
import { getServerSession } from "@/lib/serverAuth";

export const metadata = {
  title: "Advisories | SwasthSetu Supervisor",
};

export default async function SupervisorAdvisoriesPage() {
  const session = await getServerSession();
  const actorName = session?.user.fullName ?? "Sunita Deshmukh";
  return <AdvisoriesOperationsView actorName={actorName} />;
}
