import { redirect } from "next/navigation";
import { getDefaultRouteForRole } from "@/features/auth/permissions";
import { getServerSession } from "@/lib/serverAuth";

export default async function HomePage() {
  const session = await getServerSession();
  if (session) {
    redirect(getDefaultRouteForRole(session.user.role));
  }
  redirect("/login");
}
