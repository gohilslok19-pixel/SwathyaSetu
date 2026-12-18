import type { ActorContext, UserRole } from "../contracts/common";
import { AuthorizationError } from "../errors/databaseErrors";

/**
 * Backend authorization guards complementing PostgreSQL RLS (defense-in-depth).
 * Always fails closed if actor context is missing or lacks required role/area scope.
 */
export function requireAnyRole(
  actor: ActorContext,
  allowedRoles: readonly UserRole[],
  resourceLabel: string
): UserRole {
  const matched = actor.roles.find((role) => allowedRoles.includes(role));
  if (!matched) {
    throw new AuthorizationError(
      `Role authorization failed for ${resourceLabel}.`,
      actor.correlationId
    );
  }
  return matched;
}

export function requirePhcScope(actor: ActorContext, phcId: string): void {
  if (actor.roles.includes("SYSTEM_ADMIN")) {
    return;
  }
  if (!actor.assignedPhcIds.includes(phcId)) {
    throw new AuthorizationError(
      "Access denied: PHC is outside your assigned clinical scope.",
      actor.correlationId
    );
  }
}

export function requireVillageScope(actor: ActorContext, villageId: string): void {
  if (actor.roles.includes("SYSTEM_ADMIN")) {
    return;
  }
  if (!actor.assignedVillageIds.includes(villageId)) {
    throw new AuthorizationError(
      "Access denied: Village is outside your assigned operational scope.",
      actor.correlationId
    );
  }
}
