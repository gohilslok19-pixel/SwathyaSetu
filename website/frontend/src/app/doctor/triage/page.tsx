import { TriageQueueView } from "@/features/doctor/TriageQueueView";

export const metadata = {
  title: "Triage Queue | SwasthSetu Doctor",
};

export default async function DoctorTriagePage({
  searchParams,
}: {
  searchParams: Promise<{ villageId?: string; search?: string }>;
}) {
  const params = await searchParams;
  return (
    <TriageQueueView
      initialVillageId={params.villageId ?? ""}
      initialSearch={params.search ?? ""}
    />
  );
}
