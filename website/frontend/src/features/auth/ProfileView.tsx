import { ShieldCheck, UserCheck } from "lucide-react";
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
import { getPermissionsForRole } from "@/features/auth/permissions";
import type { AuthUser } from "@/features/auth/types";

export interface ProfileViewProps {
  user: AuthUser;
}

/**
 * Displays authenticated user identity, role scope, and granted RBAC permissions.
 */
export function ProfileView({ user }: ProfileViewProps) {
  const permissions = getPermissionsForRole(user.role);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile & Access Scope"
        description="Authenticated account details and server-verified role permissions."
        actions={
          <Badge
            variant={user.role === "DOCTOR" ? "teal" : "navy"}
            icon={<UserCheck className="h-3.5 w-3.5" />}
          >
            Role: {user.role}
          </Badge>
        }
      />

      {user.isDemoUser ? (
        <AlertBanner
          variant="warning"
          title="Development-Only Mock Account"
          description="You are signed in using synthetic development credentials. Replace mock auth with PostgreSQL-backed sessions in Phase 5 before production use."
        />
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Account Summary</CardTitle>
            <CardDescription>Identity derived from your verified session cookie.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between gap-4 border-b border-border-subtle pb-2">
              <span className="text-ink-muted">Full Name</span>
              <span className="font-medium text-ink">{user.fullName}</span>
            </div>
            <div className="flex justify-between gap-4 border-b border-border-subtle pb-2">
              <span className="text-ink-muted">Username</span>
              <span className="font-mono text-xs text-ink">{user.username}</span>
            </div>
            <div className="flex justify-between gap-4 border-b border-border-subtle pb-2">
              <span className="text-ink-muted">Email</span>
              <span className="text-ink">{user.email}</span>
            </div>
            <div className="flex justify-between gap-4 border-b border-border-subtle pb-2">
              <span className="text-ink-muted">Designation</span>
              <span className="text-ink">{user.title}</span>
            </div>
            <div className="flex justify-between gap-4 border-b border-border-subtle pb-2">
              <span className="text-ink-muted">Assigned Facility</span>
              <span className="text-ink text-right">{user.facilityName}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-ink-muted">Data Scope</span>
              <span className="font-medium text-teal text-right">{user.scopeLabel}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Granted Permissions</CardTitle>
            <CardDescription>
              Centralized RBAC capabilities enforced for the {user.role} role.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {permissions.map((perm) => (
                <Badge
                  key={perm}
                  variant="neutral"
                  icon={<ShieldCheck className="h-3 w-3 text-teal" />}
                  className="font-mono text-[11px]"
                >
                  {perm}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
