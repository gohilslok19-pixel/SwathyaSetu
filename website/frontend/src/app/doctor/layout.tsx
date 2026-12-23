import { redirect } from "next/navigation";
import { AccessDeniedView } from "@/features/auth/AccessDeniedView";
import { DoctorShell } from "@/features/doctor/DoctorShell";
import { fetchLiveNotificationsForSession } from "@/lib/liveNotifications";
import { getServerSession } from "@/lib/serverAuth";

export default async function DoctorLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession();
  if (!session) {
    redirect("/login?next=/doctor");
  }

  if (session.user.role !== "DOCTOR") {
    return <AccessDeniedView user={session.user} attemptedArea="Doctor" />;
  }

  const notifications = await fetchLiveNotificationsForSession("DOCTOR");

  return (
    <DoctorShell user={session.user} notifications={notifications}>
      {children}
    </DoctorShell>
  );
}
