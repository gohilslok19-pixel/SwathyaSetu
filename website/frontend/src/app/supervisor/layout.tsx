import { redirect } from "next/navigation";
import { AccessDeniedView } from "@/features/auth/AccessDeniedView";
import { SupervisorShell } from "@/features/supervisor/SupervisorShell";
import { fetchLiveNotificationsForSession } from "@/lib/liveNotifications";
import { getServerSession } from "@/lib/serverAuth";

export default async function SupervisorLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession();
  if (!session) {
    redirect("/login?next=/supervisor");
  }

  if (session.user.role !== "SUPERVISOR") {
    return <AccessDeniedView user={session.user} attemptedArea="Supervisor" />;
  }

  const notifications = await fetchLiveNotificationsForSession("SUPERVISOR");

  return (
    <SupervisorShell user={session.user} notifications={notifications}>
      {children}
    </SupervisorShell>
  );
}
