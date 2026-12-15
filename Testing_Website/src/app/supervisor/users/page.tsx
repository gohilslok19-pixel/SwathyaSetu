import { redirect } from "next/navigation";
import { UserManagementView } from "@/features/supervisor/components";
import { getServerSession } from "@/lib/serverAuth";
import { getSupervisorUsers } from "@/services/portalService";

export default async function SupervisorUsersPage() {
  const session = await getServerSession();
  if (!session || session.user.role !== "SUPERVISOR") {
    redirect("/login?next=/supervisor/users");
  }

  const users = await getSupervisorUsers(session.user.role);
  return <UserManagementView initialUsers={users} />;
}
