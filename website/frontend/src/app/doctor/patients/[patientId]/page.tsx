import { PatientClinicalProfileView } from "@/features/doctor/PatientClinicalProfileView";
import { getServerSession } from "@/lib/serverAuth";

export const metadata = {
  title: "Patient Clinical Profile | SwasthSetu Doctor",
};

export default async function DoctorPatientDetailPage({
  params,
}: {
  params: Promise<{ patientId: string }>;
}) {
  const [{ patientId }, session] = await Promise.all([params, getServerSession()]);
  const actorName = session?.user.fullName ?? "Dr. Rajesh Kulkarni";
  return <PatientClinicalProfileView patientId={patientId} actorName={actorName} />;
}
