import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import {
  assertUuid,
  ValidationError,
  type AuditRepository,
  type DbTransactionManager,
  type UserRole,
} from "@swasthsetu/data-layer";
import { parsePaginationQuery, sendSuccess } from "../../shared/response";

interface PriorityAlertRow {
  [key: string]: unknown;
  id: string;
  visit_id: string;
  patient_id: string;
  village_id: string;
  risk_evaluation_id: string;
  screening_risk_level: "ORANGE" | "RED";
  alert_reasons: string[];
  rule_version: string;
  delivery_status: "PENDING" | "DISPATCHED" | "ACKNOWLEDGED" | "FAILED";
  bypassed_ai_pipeline: boolean;
  created_at: string;
  acknowledged_at: string | null;
}

/**
 * Priority Alert Outbox API for RED and ORANGE screenings.
 * Bypasses AI/analytics pipelines and enables reconnect catch-up of missed alerts.
 */
export function createAlertsRouter(deps: {
  db: DbTransactionManager;
  auditRepo: AuditRepository;
  authenticate: (req: Request, res: Response, next: NextFunction) => Promise<void>;
  requireRoles: (
    roles: readonly UserRole[],
    label: string
  ) => (req: Request, res: Response, next: NextFunction) => Promise<void>;
}): Router {
  const router = Router();
  router.use(deps.authenticate);

  router.get(
    "/priority",
    deps.requireRoles(
      ["DOCTOR", "SUPERVISOR", "ASHA_WORKER", "SYSTEM_ADMIN"],
      "priority alert retrieval"
    ),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const { page, pageSize } = parsePaginationQuery(req);
        const offset = (page - 1) * pageSize;

        const statusFilter =
          typeof req.query.status === "string" &&
          ["PENDING", "DISPATCHED", "ACKNOWLEDGED", "FAILED"].includes(req.query.status)
            ? req.query.status
            : null;
        const sinceIso = typeof req.query.since === "string" ? req.query.since : null;

        if (sinceIso && Number.isNaN(Date.parse(sinceIso))) {
          throw new ValidationError("Query parameter 'since' must be a valid ISO timestamp.", {
            since: "Invalid ISO-8601 timestamp",
          });
        }

        const items = await deps.db.withAuthorizedTransaction(actor, async (tx) => {
          const result = await tx.query<PriorityAlertRow>(
            `SELECT id, visit_id, patient_id, village_id, risk_evaluation_id,
                    screening_risk_level, alert_reasons, rule_version,
                    delivery_status, bypassed_ai_pipeline, created_at, acknowledged_at
             FROM priority_alert_outbox
             WHERE ($1::text IS NULL OR delivery_status = $1)
               AND ($2::timestamptz IS NULL OR created_at >= $2::timestamptz)
             ORDER BY
               CASE screening_risk_level WHEN 'RED' THEN 0 ELSE 1 END,
               created_at DESC
             LIMIT $3 OFFSET $4`,
            [statusFilter, sinceIso, pageSize, offset]
          );

          const isSupervisorOnly =
            actor.roles.includes("SUPERVISOR") &&
            !actor.roles.includes("DOCTOR") &&
            !actor.roles.includes("SYSTEM_ADMIN");

          return result.rows.map((row) => ({
            id: row.id,
            visitId: row.visit_id,
            // Supervisors receive de-identified alert coordinates without patient clinical identity
            patientId: isSupervisorOnly ? undefined : row.patient_id,
            villageId: row.village_id,
            riskEvaluationId: row.risk_evaluation_id,
            screeningRiskLevel: row.screening_risk_level,
            alertReasons: isSupervisorOnly ? [] : row.alert_reasons,
            ruleVersion: row.rule_version,
            deliveryStatus: row.delivery_status,
            bypassedAiPipeline: row.bypassed_ai_pipeline,
            createdAtUtc: row.created_at,
            acknowledgedAtUtc: row.acknowledged_at,
          }));
        });

        sendSuccess(req, res, { items, page, pageSize });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/priority/:alertId/acknowledge",
    deps.requireRoles(
      ["DOCTOR", "SUPERVISOR", "SYSTEM_ADMIN"],
      "priority alert acknowledgement"
    ),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const alertId = assertUuid(String(req.params.alertId ?? ""), "alertId");

        const updated = await deps.db.withAuthorizedTransaction(actor, async (tx) => {
          const resRow = await tx.query<PriorityAlertRow>(
            `UPDATE priority_alert_outbox
             SET delivery_status = 'ACKNOWLEDGED',
                 acknowledged_at = NOW(),
                 acknowledged_by_user_id = $2
             WHERE id = $1
             RETURNING id, visit_id, patient_id, village_id, risk_evaluation_id,
                       screening_risk_level, alert_reasons, rule_version,
                       delivery_status, bypassed_ai_pipeline, created_at, acknowledged_at`,
            [alertId, actor.userId]
          );

          const row = resRow.rows[0];
          if (!row) {
            return null;
          }

          await deps.auditRepo.appendAuditEvent(tx, {
            actorUserId: actor.userId,
            actorRole: actor.roles[0] ?? "SYSTEM_ADMIN",
            action: "PRIORITY_ALERT_ACKNOWLEDGED",
            entityType: "PRIORITY_ALERT_OUTBOX",
            entityId: row.id,
            correlationId: actor.correlationId,
            safeMetadata: {
              screeningRiskLevel: row.screening_risk_level,
              bypassedAiPipeline: row.bypassed_ai_pipeline,
            },
          });

          return row;
        });

        if (!updated) {
          throw new ValidationError("Priority alert not found or outside authorized village scope.", {
            alertId: "Not found",
          });
        }

        sendSuccess(req, res, {
          id: updated.id,
          deliveryStatus: updated.delivery_status,
          acknowledgedAtUtc: updated.acknowledged_at,
          bypassedAiPipeline: updated.bypassed_ai_pipeline,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
