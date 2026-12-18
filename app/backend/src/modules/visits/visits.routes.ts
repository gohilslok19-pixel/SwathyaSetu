import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import {
  requireVillageScope,
  type DbTransactionManager,
  type RecordHealthVisitInput,
  type UserRole,
  type VisitRepository,
} from "@swasthsetu/data-layer";
import { parsePaginationQuery, sendSuccess } from "../../shared/response";

export function createVisitsRouter(deps: {
  db: DbTransactionManager;
  visitRepo: VisitRepository;
  authenticate: (req: Request, res: Response, next: NextFunction) => Promise<void>;
  requireRoles: (
    roles: readonly UserRole[],
    label: string
  ) => (req: Request, res: Response, next: NextFunction) => Promise<void>;
}): Router {
  const router = Router();
  router.use(deps.authenticate);

  /**
   * Append-only screening visit persistence (idempotent on clientEventUuid).
   * Preserves local/configured risk evaluation without inventing clinical thresholds.
   */
  router.post(
    "/",
    deps.requireRoles(["ASHA_WORKER", "SYSTEM_ADMIN"], "health visit recording"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const body = req.body as RecordHealthVisitInput;
        requireVillageScope(actor, body.villageId);

        const result = await deps.db.withAuthorizedTransaction(actor, (tx) =>
          deps.visitRepo.recordVisitWithEvaluation(tx, actor, body)
        );
        sendSuccess(req, res, result, result.created ? 201 : 200);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    "/patient/:patientId",
    deps.requireRoles(["DOCTOR", "ASHA_WORKER", "SYSTEM_ADMIN"], "patient visit history"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const patientId = String(req.params.patientId ?? "");
        const pagination = parsePaginationQuery(req);

        const result = await deps.db.withAuthorizedTransaction(actor, (tx) =>
          deps.visitRepo.listVisitsByPatient(tx, patientId, pagination)
        );
        sendSuccess(req, res, result);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
