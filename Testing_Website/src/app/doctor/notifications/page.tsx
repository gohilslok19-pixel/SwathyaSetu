import { NotificationsView } from "@/features/auth/NotificationsView";
import { getServerSession } from "@/lib/serverAuth";
import { getAuthService } from "@/services";

export default async function DoctorNotificationsPage() {
  const session = await getServerSession();
  const notifications = session
    ? await getAuthService().getNotificationsForRole(session.user.role)
    : [];

  return <NotificationsView role="DOCTOR" initialNotifications={notifications} />;
}
