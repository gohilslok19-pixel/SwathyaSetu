import { TriageQueueView } from "@/features/doctor/TriageQueueView";

export const metadata = {
  title: "Patient Records | SwasthSetu Doctor",
};

export default async function DoctorPatientsDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string }>;
}) {
  const params = await searchParams;
  return (
    <TriageQueueView
      title="Authorized Patient Screening Records"
      description="Searchable PHC patient directory across households, villages, and screening categories."
      initialSearch={params.search ?? ""}
    />
  );
}
