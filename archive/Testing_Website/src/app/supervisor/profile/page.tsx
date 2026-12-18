import { ProfileView } from "@/features/auth/ProfileView";
import { getServerSession } from "@/lib/serverAuth";

export default async function SupervisorProfilePage() {
  const session = await getServerSession();
  if (!session) return null;

  return <ProfileView user={session.user} />;
}
