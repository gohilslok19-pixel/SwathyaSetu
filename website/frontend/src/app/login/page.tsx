import { redirect } from "next/navigation";
import { LoginForm } from "@/features/auth/LoginForm";
import { getDefaultRouteForRole } from "@/features/auth/permissions";
import { getServerSession } from "@/lib/serverAuth";

export default async function LoginPage() {
  const session = await getServerSession();
  if (session) {
    redirect(getDefaultRouteForRole(session.user.role));
  }

  return <LoginForm />;
}
