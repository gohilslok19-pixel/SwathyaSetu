import { notFound, redirect } from "next/navigation";
import { PatientProfileView } from "@/features/doctor/components";
import { getServerSession } from "@/lib/serverAuth";
import { getClinicalCaseById } from "@/services/portalService";

export default async function DoctorPatientProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession();
  if (!session || session.user.role !== "DOCTOR") {
    redirect("/login?next=/doctor/patients");
  }

  const { id } = await params;
  const record = await getClinicalCaseById(session.user.role, id);
  if (!record) {
    notFound();
  }

  return <PatientProfileView record={record} doctorName={session.user.fullName} />;
}
