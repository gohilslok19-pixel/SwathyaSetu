import Link from "next/link";
import { Stethoscope } from "lucide-react";
import { PageHeader } from "@/components/layout";
import {
  AlertBanner,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { DOCTOR_PHASE2_MODULES } from "@/features/doctor/navigation";
import { getServerSession } from "@/lib/serverAuth";

export default async function DoctorOverviewPage() {
  const session = await getServerSession();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Doctor Overview"
        description="Clinical screening triage, referral management, and patient follow-up workspace."
        actions={
          <Badge variant="teal" icon={<Stethoscope className="h-3.5 w-3.5" />}>
            DOCTOR · Phase 1 Shell
          </Badge>
        }
      />

      <AlertBanner
        variant="info"
        title={`Signed in as ${session?.user.fullName ?? "PHC Doctor"}`}
        description="Authentication, role-scoped navigation, profile permissions, and notifications are active. Clinical triage queues and patient records will be implemented in Phase 2."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Phase 1 Verified Capabilities</CardTitle>
            <CardDescription>
              Active controls in your role-isolated Doctor shell.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-ink-secondary">
            <p>
              • Server-verified <code className="font-mono text-xs text-ink">DOCTOR</code> HTTP-only
              session with automatic fail-closed route protection.
            </p>
            <p>
              • Distinct Doctor sidebar layout keeping clinical navigation separate from Supervisor
              operational administration.
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              <Link
                href="/doctor/notifications"
                className="inline-flex h-9 items-center justify-center rounded-lg border border-border-strong bg-surface px-3 text-xs font-medium text-ink hover:bg-surface-muted"
              >
                Open Notifications
              </Link>
              <Link
                href="/doctor/profile"
                className="inline-flex h-9 items-center justify-center rounded-lg bg-navy px-3 text-xs font-medium text-white hover:bg-navy-hover"
              >
                View Profile &amp; Permissions
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Scheduled for Phase 2</CardTitle>
            <CardDescription>
              Clinical modules intentionally locked until Phase 2 approval.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {DOCTOR_PHASE2_MODULES.map((mod) => (
              <div
                key={mod.name}
                className="flex items-start justify-between gap-3 rounded-lg border border-border-subtle bg-canvas/70 px-3 py-2"
              >
                <div>
                  <p className="text-sm font-medium text-ink">{mod.name}</p>
                  <p className="text-xs text-ink-secondary">{mod.detail}</p>
                </div>
                <Badge variant="neutral">Phase 2</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
