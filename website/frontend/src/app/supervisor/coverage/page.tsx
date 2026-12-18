import { VillagesCoverageView } from "@/features/supervisor/VillagesCoverageView";

export const metadata = {
  title: "Coverage & Targets | SwasthSetu Supervisor",
};

export default function SupervisorCoveragePage() {
  return <VillagesCoverageView mode="coverage" />;
}
