import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import {
  ValidationError,
  type ClinicalWorkflowService,
  type CreateDoctorAdviceInput,
  type CreateDoctorNoteInput,
  type ReferralStatus,
  type RiskLevel,
  type ScheduleFollowUpInput,
  type TransitionReferralInput,
  type UserRole,
} from "@swasthsetu/data-layer";
import { parsePaginationQuery, sendSuccess } from "../../shared/response";

export function createReferralsRouter(deps: {
  clinicalService: ClinicalWorkflowService;
  authenticate: (req: Request, res: Response, next: NextFunction) => Promise<void>;
  requireRoles: (
    roles: readonly UserRole[],
    label: string
  ) => (req: Request, res: Response, next: NextFunction) => Promise<void>;
}): Router {
  const router = Router();
  router.use(deps.authenticate);

  router.get(
    "/triage-queue",
    deps.requireRoles(["DOCTOR", "SYSTEM_ADMIN"], "doctor triage queue"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const phcId = typeof req.query.phcId === "string" ? req.query.phcId : "";
        if (!phcId) {
          throw new ValidationError("Query parameter phcId is required.", {
            phcId: "Required",
          });
        }

        const pagination = parsePaginationQuery(req);
        const status =
          typeof req.query.status === "string"
            ? (req.query.status as ReferralStatus)
            : undefined;
        const severity =
          typeof req.query.severity === "string"
            ? (req.query.severity as RiskLevel)
            : undefined;
        const villageId =
          typeof req.query.villageId === "string" ? req.query.villageId : undefined;

        const queue = await deps.clinicalService.getDoctorTriageQueue(actor, {
          phcId,
          status,
          severity,
          villageId,
          ...pagination,
        });
        sendSuccess(req, res, queue);
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    "/:referralId/status",
    deps.requireRoles(["DOCTOR", "SYSTEM_ADMIN"], "referral status transition"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const referralId = String(req.params.referralId ?? "");
        const body = req.body as Omit<TransitionReferralInput, "referralId">;

        const updated = await deps.clinicalService.transitionReferral(actor, {
          ...body,
          referralId,
        });
        sendSuccess(req, res, updated);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/:referralId/notes",
    deps.requireRoles(["DOCTOR", "SYSTEM_ADMIN"], "doctor clinical note"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const referralId = String(req.params.referralId ?? "");
        const body = req.body as Omit<CreateDoctorNoteInput, "referralId">;

        const created = await deps.clinicalService.addDoctorNote(actor, {
          ...body,
          referralId,
        });
        sendSuccess(req, res, created, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/advice",
    deps.requireRoles(["DOCTOR", "SYSTEM_ADMIN"], "doctor advice to ASHA"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const body = req.body as CreateDoctorAdviceInput;
        const created = await deps.clinicalService.sendDoctorAdvice(actor, body);
        sendSuccess(req, res, created, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/follow-ups",
    deps.requireRoles(["DOCTOR", "ASHA_WORKER", "SYSTEM_ADMIN"], "follow-up scheduling"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const body = req.body as ScheduleFollowUpInput;
        const created = await deps.clinicalService.scheduleFollowUp(actor, body);
        sendSuccess(req, res, created, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
