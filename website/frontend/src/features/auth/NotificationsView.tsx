"use client";

import * as React from "react";
import { Bell, Check } from "lucide-react";
import { PageHeader } from "@/components/layout";
import { AlertBanner, Badge, Button, Card, CardContent, EmptyState } from "@/components/ui";
import type { RoleNotificationItem } from "@/features/auth/types";
import { publicConfig } from "@/lib/env";
import { formatDateTime } from "@/lib/utils";
import type { UserRole } from "@/types/domain";

export interface NotificationsViewProps {
  role: UserRole;
  initialNotifications: RoleNotificationItem[];
}

/**
 * Role-scoped notifications feed for Phase 1 shell verification.
 */
export function NotificationsView({ role, initialNotifications }: NotificationsViewProps) {
  const [items, setItems] = React.useState<RoleNotificationItem[]>(initialNotifications);
  const [filter, setFilter] = React.useState<"ALL" | "UNREAD">("ALL");

  React.useEffect(() => {
    if (publicConfig.dataMode !== "api") return;
    const id = window.setInterval(async () => {
      try {
        const res = await fetch("/api/auth/notifications", {
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          ok?: boolean;
          notifications?: RoleNotificationItem[];
        };
        if (json.ok && Array.isArray(json.notifications)) {
          setItems(json.notifications);
        }
      } catch {
        // Keep current notifications on transient network error
      }
    }, 10_000);
    return () => window.clearInterval(id);
  }, []);

  const visibleItems = React.useMemo(
    () => (filter === "UNREAD" ? items.filter((item) => !item.read) : items),
    [filter, items]
  );

  const unreadCount = items.filter((item) => !item.read).length;

  const markAsRead = (id: string) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, read: true } : item)));
  };

  const markAllRead = () => {
    setItems((prev) => prev.map((item) => ({ ...item, read: true })));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description={
          publicConfig.dataMode === "api"
            ? `Live priority alert outbox feed for ${role} workflows (auto-refreshes every 10s).`
            : `Role-scoped feed for ${role} workflows (synthetic preview mode).`
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={filter === "ALL" ? "primary" : "outline"}
              onClick={() => setFilter("ALL")}
            >
              All ({items.length})
            </Button>
            <Button
              size="sm"
              variant={filter === "UNREAD" ? "primary" : "outline"}
              onClick={() => setFilter("UNREAD")}
            >
              Unread ({unreadCount})
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={unreadCount === 0}
              leftIcon={<Check className="h-4 w-4" />}
              onClick={markAllRead}
            >
              Mark All Read
            </Button>
          </div>
        }
      />

      <AlertBanner
        variant="info"
        title={
          publicConfig.dataMode === "api"
            ? "Live Priority Alert Outbox Feed"
            : "Development Notification Feed"
        }
        description={
          publicConfig.dataMode === "api"
            ? "Connected to /api/v1/alerts/priority (AI-bypassed RED & ORANGE triage outbox with role-based PII isolation)."
            : "Running in synthetic mock mode. Switch NEXT_PUBLIC_DATA_MODE=api to stream live PostgreSQL priority alerts."
        }
      />

      {visibleItems.length === 0 ? (
        <EmptyState
          title="No notifications in this view"
          description="You are caught up on all role notifications."
        />
      ) : (
        <div className="space-y-3">
          {visibleItems.map((item) => (
            <Card
              key={item.id}
              className={!item.read ? "border-teal/40 bg-teal-subtle/20" : undefined}
            >
              <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Bell className="h-4 w-4 text-teal" aria-hidden="true" />
                    <p className="text-sm font-semibold text-ink">{item.title}</p>
                    <Badge variant={item.read ? "neutral" : "info"}>
                      {item.read ? "Read" : "Unread"}
                    </Badge>
                    <Badge variant="navy">{item.category}</Badge>
                  </div>
                  <p className="text-sm text-ink-secondary">{item.description}</p>
                  <p className="text-xs text-ink-muted">{formatDateTime(item.createdAt)}</p>
                </div>
                {!item.read ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => markAsRead(item.id)}
                    className="shrink-0"
                  >
                    Mark Read
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
