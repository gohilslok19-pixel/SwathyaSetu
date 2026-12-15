import { redirect } from "next/navigation";
import { PatientRecordsView } from "@/features/doctor/components";
import { getServerSession } from "@/lib/serverAuth";
import { getClinicalCases } from "@/services/portalService";

export default async function DoctorPatientsPage() {
  const session = await getServerSession();
  if (!session || session.user.role !== "DOCTOR") {
    redirect("/login?next=/doctor/patients");
  }

  const records = await getClinicalCases(session.user.role);
  return <PatientRecordsView records={records} />;
}
