import { redirect } from "next/navigation";
import { DoctorAdviceView } from "@/features/doctor/components";
import { getServerSession } from "@/lib/serverAuth";
import { getClinicalCases, getDoctorAdvices } from "@/services/portalService";

export default async function DoctorAdvicePage() {
  const session = await getServerSession();
  if (!session || session.user.role !== "DOCTOR") {
    redirect("/login?next=/doctor/advice");
  }

  const [adviceList, patients] = await Promise.all([
    getDoctorAdvices(session.user.role),
    getClinicalCases(session.user.role),
  ]);

  return <DoctorAdviceView initialAdvice={adviceList} patients={patients} />;
}
