import { OutbreakInsightsView } from "@/features/doctor/OutbreakInsightsView";
import { getServerSession } from "@/lib/serverAuth";

export const metadata = {
  title: "Outbreak Insights | SwasthSetu Doctor",
};

export default async function DoctorOutbreakInsightsPage() {
  const session = await getServerSession();
  const actorName = session?.user.fullName ?? "Dr. Rajesh Kulkarni";
  return <OutbreakInsightsView actorName={actorName} />;
}
