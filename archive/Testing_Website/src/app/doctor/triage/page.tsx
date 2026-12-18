import { redirect } from "next/navigation";
import { TriageQueueView } from "@/features/doctor/components";
import { getServerSession } from "@/lib/serverAuth";
import { getClinicalCases } from "@/services/portalService";

export default async function DoctorTriagePage() {
  const session = await getServerSession();
  if (!session || session.user.role !== "DOCTOR") {
    redirect("/login?next=/doctor/triage");
  }

  const cases = await getClinicalCases(session.user.role);
  return <TriageQueueView initialCases={cases} />;
}
