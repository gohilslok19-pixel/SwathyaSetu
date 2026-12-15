import { redirect } from "next/navigation";
import { AccessDeniedView } from "@/features/auth/AccessDeniedView";
import { SupervisorShell } from "@/features/supervisor/SupervisorShell";
import { getServerSession } from "@/lib/serverAuth";
import { getAuthService } from "@/services";

export default async function SupervisorLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession();
  if (!session) {
    redirect("/login?next=/supervisor");
  }

  if (session.user.role !== "SUPERVISOR") {
    return <AccessDeniedView user={session.user} attemptedArea="Supervisor" />;
  }

  const notifications = await getAuthService().getNotificationsForRole("SUPERVISOR");

  return (
    <SupervisorShell user={session.user} notifications={notifications}>
      {children}
    </SupervisorShell>
  );
}
