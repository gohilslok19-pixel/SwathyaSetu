import { DoctorAdviceView } from "@/features/doctor/DoctorAdviceView";
import { getServerSession } from "@/lib/serverAuth";

export const metadata = {
  title: "Doctor Advice | SwasthSetu Doctor",
};

export default async function DoctorAdvicePage() {
  const session = await getServerSession();
  const actorName = session?.user.fullName ?? "Dr. Rajesh Kulkarni";
  return <DoctorAdviceView actorName={actorName} />;
}
