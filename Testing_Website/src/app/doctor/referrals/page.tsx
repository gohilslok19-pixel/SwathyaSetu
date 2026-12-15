import { redirect } from "next/navigation";
import { ReferralWorkflowView } from "@/features/doctor/components";
import { getServerSession } from "@/lib/serverAuth";
import { getClinicalCases } from "@/services/portalService";

export default async function DoctorReferralsPage() {
  const session = await getServerSession();
  if (!session || session.user.role !== "DOCTOR") {
    redirect("/login?next=/doctor/referrals");
  }

  const cases = await getClinicalCases(session.user.role);
  return <ReferralWorkflowView initialCases={cases} />;
}
