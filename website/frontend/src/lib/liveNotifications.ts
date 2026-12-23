import { cookies } from "next/headers";
import type { RoleNotificationItem } from "@/features/auth/types";
import { publicConfig } from "@/lib/env";
import { BACKEND_TOKEN_COOKIE_NAME, getServerBackendConfig } from "@/lib/serverConfig";
import { getAuthService } from "@/services";
import type { UserRole } from "@/types/domain";

interface BackendPriorityAlert {
  id: string;
  screeningRiskLevel: "RED" | "ORANGE";
  villageId: string;
  alertReasons?: string[];
  ruleVersion: string;
  deliveryStatus: "PENDING" | "DISPATCHED" | "ACKNOWLEDGED" | "FAILED";
  createdAtUtc: string;
}

/**
 * Fetches live priority-outbox notifications from the Express backend when running
 * in NEXT_PUBLIC_DATA_MODE=api, falling back safely to synthetic notifications in mock mode.
 */
export async function fetchLiveNotificationsForSession(
  role: UserRole
): Promise<RoleNotificationItem[]> {
  if (publicConfig.dataMode !== "api") {
    return getAuthService().getNotificationsForRole(role);
  }

  try {
    const cookieStore = await cookies();
    const backendToken = cookieStore.get(BACKEND_TOKEN_COOKIE_NAME)?.value;
    if (!backendToken) {
      return [];
    }

    const { backendApiUrl } = getServerBackendConfig();
    const upstream = await fetch(`${backendApiUrl}/api/v1/alerts/priority?pageSize=15`, {
      headers: { Authorization: `Bearer ${backendToken}` },
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });

    if (!upstream.ok) {
      return getAuthService().getNotificationsForRole(role);
    }

    const json = (await upstream.json().catch(() => null)) as {
      ok?: boolean;
      data?: BackendPriorityAlert[] | { items?: BackendPriorityAlert[] };
    } | null;

    const rawItems = Array.isArray(json?.data)
      ? json.data
      : Array.isArray(json?.data?.items)
        ? json.data.items
        : null;

    if (!json?.ok || !rawItems) {
      return [];
    }

    const isSupervisor = role === "SUPERVISOR";
    return rawItems.map((alert) => ({
      id: alert.id,
      roleScope: role,
      title: isSupervisor
        ? `${alert.screeningRiskLevel} Village Priority Alert`
        : `${alert.screeningRiskLevel} Screening Alert — Triage Action Needed`,
      description: isSupervisor
        ? `Priority screening event recorded in village catchment (rule ${alert.ruleVersion}). Individual clinical records remain restricted to PHC doctors.`
        : `${(alert.alertReasons ?? []).slice(0, 2).join("; ") || "Rule-evaluated high-risk screening"} (rule ${alert.ruleVersion})`,
      category: alert.screeningRiskLevel === "RED" ? "WORKFLOW" : "SYNC",
      createdAt: alert.createdAtUtc,
      read: alert.deliveryStatus === "ACKNOWLEDGED",
    }));
  } catch {
    return [];
  }
}
