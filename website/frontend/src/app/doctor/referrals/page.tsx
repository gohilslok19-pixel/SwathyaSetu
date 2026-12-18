import { ReferralsWorkflowView } from "@/features/doctor/ReferralsWorkflowView";
import { getServerSession } from "@/lib/serverAuth";

export const metadata = {
  title: "Referrals | SwasthSetu Doctor",
};

export default async function DoctorReferralsPage() {
  const session = await getServerSession();
  const actorName = session?.user.fullName ?? "Dr. Rajesh Kulkarni";
  return <ReferralsWorkflowView actorName={actorName} />;
}
