import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import {
  requireVillageScope,
  type ClinicalWorkflowService,
  type CreateHouseholdInput,
  type CreateHouseholdMemberInput,
  type DbTransactionManager,
  type PatientRepository,
  type RecordPatientConsentInput,
  type UserRole,
} from "@swasthsetu/data-layer";
import { parsePaginationQuery, sendSuccess } from "../../shared/response";

export function createPatientsRouter(deps: {
  db: DbTransactionManager;
  patientRepo: PatientRepository;
  clinicalService: ClinicalWorkflowService;
  authenticate: (req: Request, res: Response, next: NextFunction) => Promise<void>;
  requireRoles: (
    roles: readonly UserRole[],
    label: string
  ) => (req: Request, res: Response, next: NextFunction) => Promise<void>;
}): Router {
  const router = Router();
  router.use(deps.authenticate);

  router.post(
    "/households",
    deps.requireRoles(["ASHA_WORKER", "SYSTEM_ADMIN"], "household registration"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const body = req.body as CreateHouseholdInput;
        requireVillageScope(actor, body.villageId);

        const created = await deps.db.withAuthorizedTransaction(actor, (tx) =>
          deps.patientRepo.createHousehold(tx, actor, body)
        );
        sendSuccess(req, res, created, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/members",
    deps.requireRoles(["ASHA_WORKER", "SYSTEM_ADMIN"], "patient member registration"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const body = req.body as CreateHouseholdMemberInput;
        requireVillageScope(actor, body.villageId);

        const created = await deps.db.withAuthorizedTransaction(actor, (tx) =>
          deps.patientRepo.createHouseholdMember(tx, actor, body)
        );
        sendSuccess(req, res, created, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  // Supervisor is intentionally excluded from raw patient lists (defaults to aggregates)
  router.get(
    "/villages/:villageId/members",
    deps.requireRoles(["DOCTOR", "ASHA_WORKER", "SYSTEM_ADMIN"], "village patient list"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const villageId = String(req.params.villageId ?? "");
        const pagination = parsePaginationQuery(req);

        const result = await deps.db.withAuthorizedTransaction(actor, (tx) =>
          deps.patientRepo.listMembersByVillage(tx, villageId, pagination)
        );
        sendSuccess(req, res, result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    "/members/:memberId",
    deps.requireRoles(["DOCTOR", "ASHA_WORKER", "SYSTEM_ADMIN"], "patient clinical profile"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const memberId = String(req.params.memberId ?? "");
        const member = await deps.clinicalService.viewAuthorizedPatientProfile(
          actor,
          memberId,
          "API_PATIENT_PROFILE_READ"
        );
        sendSuccess(req, res, member);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/members/:memberId/consents",
    deps.requireRoles(["ASHA_WORKER", "DOCTOR", "SYSTEM_ADMIN"], "patient consent recording"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const memberId = String(req.params.memberId ?? "");
        const body = req.body as Omit<RecordPatientConsentInput, "patientId">;
        const created = await deps.db.withAuthorizedTransaction(actor, (tx) =>
          deps.patientRepo.recordConsent(tx, actor, {
            ...body,
            patientId: memberId,
          })
        );
        sendSuccess(req, res, created, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
