import { redirect } from "next/navigation";
import { OutbreakInsightsView } from "@/features/doctor/components";
import { getServerSession } from "@/lib/serverAuth";
import { getOutbreakInsights } from "@/services/portalService";

export default async function DoctorOutbreakInsightsPage() {
  const session = await getServerSession();
  if (!session || session.user.role !== "DOCTOR") {
    redirect("/login?next=/doctor/outbreak-insights");
  }

  const { summary, signals } = await getOutbreakInsights(session.user.role);
  return <OutbreakInsightsView summary={summary} signals={signals} />;
}
