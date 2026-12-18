import { VillagesCoverageView } from "@/features/supervisor/VillagesCoverageView";

export const metadata = {
  title: "Villages | SwasthSetu Supervisor",
};

export default async function SupervisorVillagesPage({
  searchParams,
}: {
  searchParams: Promise<{ villageId?: string }>;
}) {
  const params = await searchParams;
  return <VillagesCoverageView initialVillageId={params.villageId ?? ""} mode="villages" />;
}
