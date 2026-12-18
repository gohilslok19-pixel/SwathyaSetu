"use client";

import * as React from "react";
import { Plus, Search, ShieldCheck, UserCheck } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, useToast } from "@/components/ui";
import type { BlockUserRecord } from "@/types/domain";

export interface UserManagementViewProps {
  initialUsers: BlockUserRecord[];
}

export function UserManagementView({ initialUsers }: UserManagementViewProps) {
  const { toast } = useToast();
  const [users, setUsers] = React.useState(initialUsers);
  const [search, setSearch] = React.useState("");
  const [fullName, setFullName] = React.useState("");
  const [role, setRole] = React.useState<BlockUserRecord["role"]>("ASHA Worker");
  const [scope, setScope] = React.useState("Rampur Village");

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter(
      (u) =>
        !q ||
        u.fullName.toLowerCase().includes(q) ||
        u.userCode.toLowerCase().includes(q) ||
        u.assignedScope.toLowerCase().includes(q)
    );
  }, [users, search]);

  const handleProvision = (event: React.FormEvent) => {
    event.preventDefault();
    if (!fullName.trim()) {
      toast({
        title: "Enter user full name",
        description: "Provide the name of the health worker or medical officer.",
        variant: "warning",
      });
      return;
    }

    const prefix = role === "Doctor" ? "DOC" : role === "Supervisor" ? "SUP" : "ASH";
    const created: BlockUserRecord = {
      id: `usr-${Date.now()}`,
      userCode: `${prefix}-${Math.floor(100 + Math.random() * 899)}`,
      fullName: fullName.trim(),
      role,
      phcName: "PHC Rampur",
      assignedScope: scope,
      status: "Pending Activation",
      lastActive: "Provisioned just now",
    };

    setUsers((prev) => [created, ...prev]);
    setFullName("");
    toast({
      title: `Provisioned ${created.fullName}`,
      description: `Assigned ${created.role} credentials (${created.userCode}) scoped to ${created.assignedScope}.`,
      variant: "success",
    });
  };

  const toggleStatus = (item: BlockUserRecord) => {
    const next: BlockUserRecord["status"] =
      item.status === "Active" ? "Pending Activation" : "Active";
    setUsers((prev) => prev.map((u) => (u.id === item.id ? { ...u, status: next } : u)));
    toast({
      title: `${item.fullName}: ${next}`,
      description: "Access scope state updated in block directory.",
      variant: "info",
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-ink">
          Block Access &amp; User Provisioning
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Manage block PHC Doctors, ANM Supervisors, and village ASHA worker role assignments.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Provision New Block User</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleProvision} className="space-y-4">
              <div>
                <label
                  htmlFor="usr-name"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted"
                >
                  Full Name
                </label>
                <input
                  id="usr-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Kavita Kumari"
                  className="h-10 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm text-ink outline-none focus:border-teal"
                />
              </div>

              <div>
                <label
                  htmlFor="usr-role"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted"
                >
                  Portal Role
                </label>
                <select
                  id="usr-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as BlockUserRecord["role"])}
                  className="h-10 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm text-ink outline-none focus:border-teal"
                >
                  <option value="ASHA Worker">ASHA Worker (Android Offline App)</option>
                  <option value="Doctor">Doctor (PHC Clinical Portal)</option>
                  <option value="Supervisor">Supervisor (Block Operations Portal)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="usr-scope"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted"
                >
                  Assigned Village / PHC Catchment
                </label>
                <input
                  id="usr-scope"
                  type="text"
                  value={scope}
                  onChange={(e) => setScope(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm text-ink outline-none focus:border-teal"
                />
              </div>

              <div className="flex items-start gap-2 rounded-xl bg-teal-subtle p-3 text-xs text-navy">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Strict RBAC isolation prevents ASHA and Supervisor credentials from opening
                  Doctor clinical notes.
                </span>
              </div>

              <Button type="submit" variant="primary" className="w-full">
                <Plus className="h-4 w-4" />
                Create User Account
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="lg:col-span-8">
          <div className="rounded-2xl border border-border-subtle bg-surface shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-5 py-4">
              <h2 className="font-display text-base font-bold text-ink">
                Rampur Block Directory ({filtered.length})
              </h2>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, code, village..."
                  className="h-9 w-full rounded-xl border border-border-subtle bg-canvas pl-9 pr-3 text-xs text-ink outline-none focus:border-teal"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border-subtle bg-canvas text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  <tr>
                    <th className="px-5 py-3">User</th>
                    <th className="px-5 py-3">Role</th>
                    <th className="px-5 py-3">Assigned Scope</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {filtered.map((u) => (
                    <tr key={u.id}>
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-ink">{u.fullName}</div>
                        <div className="font-mono text-xs text-ink-muted">
                          {u.userCode} • {u.lastActive}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge
                          variant={
                            u.role === "Doctor"
                              ? "info"
                              : u.role === "Supervisor"
                                ? "success"
                                : "neutral"
                          }
                        >
                          {u.role}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-ink">
                        <div>{u.assignedScope}</div>
                        <div className="text-ink-muted">{u.phcName}</div>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge variant={u.status === "Active" ? "success" : "warning"}>
                          {u.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Button size="sm" variant="outline" onClick={() => toggleStatus(u)}>
                          <UserCheck className="h-3.5 w-3.5" />
                          {u.status === "Active" ? "Set Pending" : "Activate"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
