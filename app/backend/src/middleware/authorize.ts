import type { NextFunction, Request, Response } from "express";
import {
  AuthorizationError,
  type AuditRepository,
  type DatabaseMetricsCollector,
  type DbTransactionManager,
  type UserRole,
} from "@swasthsetu/data-layer";

/**
 * Enforces role-based authorization on backend routes and records access-denied
 * audit events on failure.
 */
export function createRequireRoles(deps: {
  db: DbTransactionManager;
  auditRepo: AuditRepository;
  metrics: DatabaseMetricsCollector;
}) {
  return (allowedRoles: readonly UserRole[], resourceLabel: string) =>
    async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
      const actor = req.actor;
      if (!actor) {
        next(new AuthorizationError("Authentication context missing.", req.correlationId));
        return;
      }

      const hasRole = actor.roles.some((role) => allowedRoles.includes(role));
      if (!hasRole) {
        deps.metrics.recordAccessDenied();
        await deps.db
          .withAuthorizedTransaction(actor, (tx) =>
            deps.auditRepo.appendAccessDeniedEvent(tx, {
              actorUserId: actor.userId,
              actorRole: actor.roles[0] ?? null,
              attemptedResource: req.path,
              attemptedAction: req.method,
              denialReason: `Missing required role for ${resourceLabel}`,
              correlationId: req.correlationId,
            })
          )
          .catch(() => undefined);

        next(
          new AuthorizationError(
            `Access denied for ${resourceLabel}.`,
            req.correlationId
          )
        );
        return;
      }

      next();
    };
}
