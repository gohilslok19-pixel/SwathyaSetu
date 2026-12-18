import { SupervisorUsersView } from "@/features/supervisor/SupervisorUsersView";
import { getServerSession } from "@/lib/serverAuth";

export const metadata = {
  title: "User Management | SwasthSetu Supervisor",
};

export default async function SupervisorUsersPage() {
  const session = await getServerSession();
  const actorName = session?.user.fullName ?? "Sunita Deshmukh";
  return <SupervisorUsersView actorName={actorName} />;
}
