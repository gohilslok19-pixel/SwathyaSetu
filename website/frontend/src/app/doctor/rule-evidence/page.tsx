import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/layout";
import { AlertBanner, Badge } from "@/components/ui";
import { ScreeningEvidenceCard } from "@/features/doctor/ScreeningEvidenceCard";
import { SYNTHETIC_DOCTOR_EVIDENCE_RECORDS } from "@/services/mock/screeningEvidenceFixtures";

export default function DoctorRuleEvidencePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Screening Rule Evidence"
        description="Age-resolved screening triage evidence, original vs repeat vitals, activity context, and rule governance."
        actions={
          <div className="flex items-center gap-2">
            <Badge variant="teal" icon={<ShieldCheck className="h-3.5 w-3.5" />}>
              Rule Engine Phase C
            </Badge>
            <Link
              href="/doctor"
              className="inline-flex h-9 items-center justify-center rounded-lg border border-border-strong bg-surface px-3 text-xs font-medium text-ink hover:bg-surface-muted"
            >
              Back to Overview
            </Link>
          </div>
        }
      />

      <AlertBanner
        variant="warning"
        title="Synthetic Demo Evidence & Reference-Only Rules"
        description="Records shown below are fictional synthetic test data evaluated against unactivated draft reference rules (ref-v1.0.0-draft). Clinical decisions remain with qualified medical professionals."
      />

      <div className="space-y-4">
        {SYNTHETIC_DOCTOR_EVIDENCE_RECORDS.map((record) => (
          <ScreeningEvidenceCard key={record.id} record={record} />
        ))}
      </div>
    </div>
  );
}
