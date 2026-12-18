import { Activity, Clock, ShieldCheck } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ScreeningRiskBadge,
} from "@/components/ui";
import type { DoctorScreeningEvidenceRecord } from "@/services/mock/screeningEvidenceFixtures";

export interface ScreeningEvidenceCardProps {
  record: DoctorScreeningEvidenceRecord;
}

/**
 * Displays complete age-aware & activity-aware screening evidence for Doctor review:
 * age group, original vs repeat readings, activity context, symptoms, rule version, and referral status.
 */
export function ScreeningEvidenceCard({ record }: ScreeningEvidenceCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>{record.patientLabel}</CardTitle>
            <Badge variant="neutral">Synthetic Demo</Badge>
            <Badge variant="info">Referral: {record.referralStatus}</Badge>
          </div>
          <CardDescription className="mt-1">
            {record.villageName} · {record.ageSummary}
            {record.ageEstimated ? " · Estimated Age" : ""}
            {record.pregnancyOverlay !== "NONE" ? ` · ${record.pregnancyOverlay}` : ""}
          </CardDescription>
        </div>

        <ScreeningRiskBadge level={record.riskLevel} />
      </CardHeader>

      <CardContent className="space-y-4 text-sm">
        <div className="rounded-lg border border-border-subtle bg-canvas/80 p-3">
          <p className="font-medium text-ink">{record.primaryReason}</p>
          <p className="mt-1 text-xs text-ink-secondary">
            Recommended next action: {record.requiredNextAction}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-2 rounded-lg border border-border-subtle p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-ink-secondary uppercase">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Original &amp; Repeat Measurements
            </p>
            <ul className="space-y-1.5 text-xs">
              {record.measurements.map((m, idx) => (
                <li
                  key={`${m.measurementType}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded bg-surface-muted/60 px-2.5 py-1.5"
                >
                  <span className="font-medium text-ink">
                    {m.measurementType}: {m.recordedValue} {m.recordedUnit}
                    {m.normalizedValueText ? ` (${m.normalizedValueText})` : ""}
                  </span>
                  <span className="text-ink-secondary">
                    {m.isRepeatMeasurement ? "Repeat" : "Original"}
                    {m.contextNote ? ` · ${m.contextNote}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2 rounded-lg border border-border-subtle p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-ink-secondary uppercase">
              <Activity className="h-3.5 w-3.5" aria-hidden="true" />
              Activity, Heat &amp; Symptoms Context
            </p>
            <p className="text-xs text-ink">
              Activity: <span className="font-medium">{record.activityContext.recentActivity}</span>{" "}
              · Heat: <span className="font-medium">{record.activityContext.recentHeatExposure}</span>{" "}
              · Quality:{" "}
              <span className="font-medium">{record.activityContext.measurementQuality}</span>
            </p>
            <p className="text-xs text-ink-secondary">{record.activityContext.interpretationText}</p>
            <p className="text-xs text-ink">
              Symptoms:{" "}
              <span className="font-medium">
                {record.symptoms.length > 0 ? record.symptoms.join(", ") : "None reported"}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3 text-xs text-ink-secondary">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
            Rule Version: <code className="font-mono text-ink">{record.ruleVersion}</code> (
            {record.ruleApprovalStatus}) · Rule IDs: {record.ruleIds.join(", ")}
          </span>
          <span>Screening triage support only; not a diagnosis.</span>
        </div>
      </CardContent>
    </Card>
  );
}
