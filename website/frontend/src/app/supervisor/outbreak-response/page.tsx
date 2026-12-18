import { OutbreakResponseView } from "@/features/supervisor/OutbreakResponseView";
import { getServerSession } from "@/lib/serverAuth";

export const metadata = {
  title: "Outbreak Response | SwasthSetu Supervisor",
};

export default async function SupervisorOutbreakResponsePage() {
  const session = await getServerSession();
  const actorName = session?.user.fullName ?? "Sunita Deshmukh";
  return <OutbreakResponseView actorName={actorName} />;
}
