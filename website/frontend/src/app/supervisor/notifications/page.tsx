import { NotificationsView } from "@/features/auth/NotificationsView";
import { fetchLiveNotificationsForSession } from "@/lib/liveNotifications";
import { getServerSession } from "@/lib/serverAuth";

export default async function SupervisorNotificationsPage() {
  const session = await getServerSession();
  const notifications = session
    ? await fetchLiveNotificationsForSession(session.user.role)
    : [];

  return <NotificationsView role="SUPERVISOR" initialNotifications={notifications} />;
}
