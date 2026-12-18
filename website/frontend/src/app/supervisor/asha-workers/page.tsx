import { AshaWorkersView } from "@/features/supervisor/AshaWorkersView";
import { getServerSession } from "@/lib/serverAuth";

export const metadata = {
  title: "ASHA Monitoring | SwasthSetu Supervisor",
};

export default async function SupervisorAshaWorkersPage() {
  const session = await getServerSession();
  const actorName = session?.user.fullName ?? "Sunita Deshmukh";
  return <AshaWorkersView actorName={actorName} />;
}
