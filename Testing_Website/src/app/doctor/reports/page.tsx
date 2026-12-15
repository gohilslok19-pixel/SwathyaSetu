import { redirect } from "next/navigation";
import { HealthReportsView } from "@/features/doctor/components";
import { getServerSession } from "@/lib/serverAuth";
import { getDoctorReports } from "@/services/portalService";

export default async function DoctorReportsPage() {
  const session = await getServerSession();
  if (!session || session.user.role !== "DOCTOR") {
    redirect("/login?next=/doctor/reports");
  }

  const report = await getDoctorReports(session.user.role);
  return <HealthReportsView report={report} />;
}
