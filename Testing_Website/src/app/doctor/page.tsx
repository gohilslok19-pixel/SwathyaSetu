import { redirect } from "next/navigation";
import { DoctorOverviewView } from "@/features/doctor/components";
import { getServerSession } from "@/lib/serverAuth";
import { getDoctorOverview } from "@/services/portalService";

export default async function DoctorDashboardPage() {
  const session = await getServerSession();
  if (!session || session.user.role !== "DOCTOR") {
    redirect("/login?next=/doctor");
  }

  const data = await getDoctorOverview(session.user.role);

  return (
    <DoctorOverviewView
      doctorName={session.user.fullName}
      facilityName={session.user.facilityName}
      data={data}
    />
  );
}
