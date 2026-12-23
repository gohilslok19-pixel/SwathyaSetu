import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import {
  assertUuid,
  NotFoundError,
  type DbTransactionManager,
  type UserRole,
} from "@swasthsetu/data-layer";
import { parsePaginationQuery, sendSuccess } from "../../shared/response";
import type { RuleRegistryService } from "../rules/rules.service";

export function createMobileRouter(deps: {
  db: DbTransactionManager;
  ruleRegistry?: RuleRegistryService;
  l1Cache?: Map<string, { value: unknown; expiresAtMs: number }>;
  authenticate: (req: Request, res: Response, next: NextFunction) => Promise<void>;
  requireRoles: (
    roles: readonly UserRole[],
    label: string
  ) => (req: Request, res: Response, next: NextFunction) => Promise<void>;
}): Router {
  const router = Router();
  router.use(deps.authenticate);

  const l1Cache =
    deps.l1Cache ?? new Map<string, { value: unknown; expiresAtMs: number }>();
  const inFlightBootstrap = new Map<string, Promise<unknown>>();

  /**
   * Pulls assigned villages, doctor advice inbox, supervisor advisories, and
   * scheduled follow-ups for Android SQLite synchronization.
   */
  router.get(
    "/bootstrap",
    deps.requireRoles(["ASHA_WORKER", "SYSTEM_ADMIN"], "mobile field bootstrap"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const { pageSize } = parsePaginationQuery(req);
        const deviceRuleVersion = req.query.ruleVersion
          ? String(req.query.ruleVersion)
          : undefined;
        const deviceRuleChecksum = req.query.ruleChecksum
          ? String(req.query.ruleChecksum)
          : undefined;
        const activeRuleSet = deps.ruleRegistry?.getActiveBundle() ?? null;
        const cacheKey = `mobile:bootstrap:${actor.userId}:${pageSize}:${activeRuleSet?.ruleVersion ?? "none"}:${activeRuleSet?.checksumSha256 ?? "none"}:${deviceRuleVersion ?? ""}:${deviceRuleChecksum ?? ""}`;

        const cachedHit = l1Cache.get(cacheKey);
        if (cachedHit && cachedHit.expiresAtMs > Date.now()) {
          sendSuccess(req, res, cachedHit.value);
          return;
        }

        let flight = inFlightBootstrap.get(cacheKey);
        if (!flight) {
          flight = deps.db.withAuthorizedTransaction(actor, async (tx) => {
          const villages = await tx.query(
            `SELECT v.id, v.phc_id, v.code, v.name, p.name AS phc_name, p.contact_phone AS phc_phone
             FROM villages v
             JOIN phcs p ON p.id = v.phc_id
             WHERE v.status = 'ACTIVE'
             ORDER BY v.name ASC
             LIMIT $1`,
            [pageSize]
          );

          const adviceInbox = await tx.query(
            `SELECT da.id, da.patient_id, da.referral_id,
                    COALESCE(hm.full_name, 'Patient Record') AS patient_name,
                    da.advice_text, da.recommend_repeat_screening,
                    da.recommend_phc_attendance, da.delivery_status, da.created_at
             FROM doctor_advice da
             LEFT JOIN household_members hm ON hm.id = da.patient_id
             WHERE da.send_to_asha_inbox = true
             ORDER BY da.created_at DESC
             LIMIT $1`,
            [pageSize]
          );

          const advisories = await tx.query(
            `SELECT DISTINCT a.id, a.title, a.message_body, a.priority, a.published_at, a.expires_at,
                    ads.delivery_state
             FROM advisories a
             JOIN advisory_delivery_status ads ON ads.advisory_id = a.id
             WHERE a.is_active = true
               AND (a.expires_at IS NULL OR a.expires_at > now())
             ORDER BY a.published_at DESC
             LIMIT $1`,
            [pageSize]
          );

          const followUpsDue = await tx.query(
            `SELECT id, patient_id, visit_id, referral_id, due_at, status
             FROM follow_ups
             WHERE status = 'SCHEDULED'
             ORDER BY due_at ASC
             LIMIT $1`,
            [pageSize]
          );

          const freshness = deps.ruleRegistry?.checkFreshness(
            deviceRuleVersion,
            deviceRuleChecksum
          );

          return {
            villages: villages.rows,
            doctorAdviceInbox: adviceInbox.rows,
            advisories: advisories.rows,
            followUpsDue: followUpsDue.rows,
            ruleBundleStatus: deps.ruleRegistry
              ? {
                  hasActiveRuleSet: activeRuleSet !== null,
                  activeRuleVersion: activeRuleSet?.ruleVersion ?? null,
                  activeRuleChecksum: activeRuleSet?.checksumSha256 ?? null,
                  freshness,
                }
              : undefined,
            syncedAtUtc: new Date().toISOString(),
          };
        });
          inFlightBootstrap.set(cacheKey, flight);
        }

        let payload: unknown;
        try {
          payload = await flight;
        } finally {
          if (inFlightBootstrap.get(cacheKey) === flight) {
            inFlightBootstrap.delete(cacheKey);
          }
        }
        if (l1Cache.size > 200) l1Cache.clear();
        l1Cache.set(cacheKey, { value: payload, expiresAtMs: Date.now() + 3_000 });

        sendSuccess(req, res, payload);
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    "/advice/:adviceId/read",
    deps.requireRoles(["ASHA_WORKER", "SYSTEM_ADMIN"], "doctor advice acknowledgment"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const adviceId = assertUuid(req.params.adviceId, "adviceId");

        const updated = await deps.db.withAuthorizedTransaction(actor, async (tx) => {
          const result = await tx.query(
            `UPDATE doctor_advice
             SET delivery_status = 'READ_BY_ASHA',
                 read_by_asha_at = COALESCE(read_by_asha_at, now())
             WHERE id = $1
             RETURNING id, delivery_status, read_by_asha_at`,
            [adviceId]
          );
          if (result.rowCount === 0) {
            throw new NotFoundError("Doctor advice record not found.", actor.correlationId);
          }
          return result.rows[0];
        });

        sendSuccess(req, res, updated);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
