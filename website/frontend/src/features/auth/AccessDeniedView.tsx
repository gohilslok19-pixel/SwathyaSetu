import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { getDefaultRouteForRole } from "@/features/auth/permissions";
import type { AuthUser } from "@/features/auth/types";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";

export interface AccessDeniedViewProps {
  user: AuthUser;
  attemptedArea: "Doctor" | "Supervisor";
}

/**
 * Shown when an authenticated user navigates to a route outside their assigned role.
 * Changing a URL or frontend control cannot elevate privileges.
 */
export function AccessDeniedView({ user, attemptedArea }: AccessDeniedViewProps) {
  const homeHref = getDefaultRouteForRole(user.role);
  const homeLabel =
    user.role === "DOCTOR" ? "Return to Doctor Portal" : "Return to Supervisor Portal";

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12">
      <Card className="w-full max-w-lg border-risk-critical-border">
        <CardHeader className="bg-risk-critical-bg/50">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-risk-critical-bg text-risk-critical-text border border-risk-critical-border">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <CardTitle>Access Denied</CardTitle>
              <p className="text-xs font-medium text-risk-critical-text">
                403 · Role authorization required
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-ink-secondary">
            Your signed-in account (<strong>{user.fullName}</strong>) holds the{" "}
            <Badge variant="navy">{user.role}</Badge> role and is not authorized to access the{" "}
            <strong>{attemptedArea}</strong> workspace.
          </p>
          <p className="text-xs text-ink-muted">
            SwasthSetu enforces separate dashboards, permissions, and data scopes per role. Role
            selection is determined strictly by your authenticated account.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href={homeHref}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-navy px-4 text-sm font-medium text-white hover:bg-navy-hover transition-colors"
            >
              {homeLabel}
            </Link>
            <Link
              href="/login"
              className="inline-flex h-10 items-center justify-center rounded-lg border border-border-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-muted transition-colors"
            >
              Login Page
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
