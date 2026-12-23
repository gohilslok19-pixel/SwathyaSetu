import { redirect } from "next/navigation";
import { AshaMobileEmulatorView } from "@/features/asha/AshaMobileEmulatorView";
import { getDefaultRouteForRole } from "@/features/auth/permissions";
import { getServerSession } from "@/lib/serverAuth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  if (process.env.SWASTHSETU_SURFACE === "asha") {
    return <AshaMobileEmulatorView />;
  }

  const session = await getServerSession();
  if (session) {
    redirect(getDefaultRouteForRole(session.user.role));
  }
  redirect("/login");
}
