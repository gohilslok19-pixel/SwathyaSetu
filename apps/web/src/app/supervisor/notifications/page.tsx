import { NotificationsView } from "@/features/auth/NotificationsView";
import { getServerSession } from "@/lib/serverAuth";
import { getAuthService } from "@/services";

export default async function SupervisorNotificationsPage() {
  const session = await getServerSession();
  const notifications = session
    ? await getAuthService().getNotificationsForRole(session.user.role)
    : [];

  return <NotificationsView role="SUPERVISOR" initialNotifications={notifications} />;
}
