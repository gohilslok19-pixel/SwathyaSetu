import { redirect } from "next/navigation";
import { WatchlistView } from "@/features/doctor/components";
import { getServerSession } from "@/lib/serverAuth";
import { getClinicalCases } from "@/services/portalService";

export default async function DoctorWatchlistPage() {
  const session = await getServerSession();
  if (!session || session.user.role !== "DOCTOR") {
    redirect("/login?next=/doctor/watchlist");
  }

  const cases = await getClinicalCases(session.user.role);
  return <WatchlistView cases={cases} />;
}
