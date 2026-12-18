import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import type { SupervisorAggregateRiskSummary } from "@/services/mock/screeningEvidenceFixtures";

export interface AggregateRiskSummaryCardProps {
  summaries: SupervisorAggregateRiskSummary[];
}

/**
 * Privacy-scoped Supervisor view displaying aggregate 4-tier screening counts,
 * rule versions, and pending tasks per village without exposing patient identities.
 */
export function AggregateRiskSummaryCard({ summaries }: AggregateRiskSummaryCardProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Village Rule-Engine Aggregate Risk Trends</CardTitle>
            <CardDescription>
              De-identified screening counts across GREEN / AMBER / ORANGE / RED tiers (synthetic demo).
            </CardDescription>
          </div>
          <Badge variant="neutral">Aggregate Only · No Patient PII</Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {summaries.map((v) => (
            <div
              key={v.villageId}
              className="space-y-2 rounded-lg border border-border-subtle bg-canvas/70 p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-ink">{v.villageName}</p>
                <span className="font-mono text-xs text-ink-secondary">{v.ruleVersion}</span>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <Badge variant="success">GREEN: {v.greenCount}</Badge>
                <Badge variant="warning">AMBER: {v.amberCount}</Badge>
                <Badge variant="warning">ORANGE: {v.orangeCount}</Badge>
                <Badge variant="critical">RED: {v.redCount}</Badge>
              </div>
              <p className="text-xs text-ink-secondary">
                Screenings: {v.totalScreenings} · Pending referrals: {v.pendingReferrals} · Open
                response tasks: {v.openResponseTasks}
              </p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
