import Link from "next/link";
import { Users } from "lucide-react";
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
import { SUPERVISOR_PHASE3_MODULES } from "@/features/supervisor/navigation";
import { getServerSession } from "@/lib/serverAuth";

export default async function SupervisorOverviewPage() {
  const session = await getServerSession();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Supervisor Overview"
        description="Village coverage, ASHA worker sync health, medical deployment, and response operations."
        actions={
          <Badge variant="navy" icon={<Users className="h-3.5 w-3.5" />}>
            SUPERVISOR · Phase 1 Shell
          </Badge>
        }
      />

      <AlertBanner
        variant="info"
        title={`Signed in as ${session?.user.fullName ?? "Block Supervisor"}`}
        description="Authentication, role-scoped navigation, profile permissions, and notifications are active. Operational village grids and worker tables will be implemented in Phase 3."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Phase 1 Verified Capabilities</CardTitle>
            <CardDescription>
              Privacy-scoped operational shell for Block &amp; ANM Supervisors.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-ink-secondary">
            <p>
              • Server-verified <code className="font-mono text-xs text-ink">SUPERVISOR</code>{" "}
              HTTP-only session with fail-closed route checks.
            </p>
            <p>
              • Defaults to operational village and worker aggregates without exposing full patient
              clinical profiles.
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              <Link
                href="/supervisor/notifications"
                className="inline-flex h-9 items-center justify-center rounded-lg border border-border-strong bg-surface px-3 text-xs font-medium text-ink hover:bg-surface-muted"
              >
                Open Notifications
              </Link>
              <Link
                href="/supervisor/profile"
                className="inline-flex h-9 items-center justify-center rounded-lg bg-navy px-3 text-xs font-medium text-white hover:bg-navy-hover"
              >
                View Profile &amp; Permissions
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Scheduled for Phase 3</CardTitle>
            <CardDescription>
              Operational modules intentionally locked until Phase 3 approval.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {SUPERVISOR_PHASE3_MODULES.map((mod) => (
              <div
                key={mod.name}
                className="flex items-start justify-between gap-3 rounded-lg border border-border-subtle bg-canvas/70 px-3 py-2"
              >
                <div>
                  <p className="text-sm font-medium text-ink">{mod.name}</p>
                  <p className="text-xs text-ink-secondary">{mod.detail}</p>
                </div>
                <Badge variant="neutral">Phase 3</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
