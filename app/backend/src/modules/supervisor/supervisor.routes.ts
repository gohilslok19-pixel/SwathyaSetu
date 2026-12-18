import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import type {
  CreateDoctorCampAssignmentInput,
  CreateDoctorVillageAssignmentInput,
  CreateIndividualDoctorVisitRequestInput,
  CreateResponseTaskInput,
  PublishAdvisoryInput,
  SupervisorOpsService,
  TransitionResponseTaskInput,
  UserRole,
} from "@swasthsetu/data-layer";
import { parsePaginationQuery, sendSuccess } from "../../shared/response";

export function createSupervisorRouter(deps: {
  supervisorService: SupervisorOpsService;
  authenticate: (req: Request, res: Response, next: NextFunction) => Promise<void>;
  requireRoles: (
    roles: readonly UserRole[],
    label: string
  ) => (req: Request, res: Response, next: NextFunction) => Promise<void>;
}): Router {
  const router = Router();
  router.use(deps.authenticate);

  router.get(
    "/coverage",
    deps.requireRoles(["SUPERVISOR", "DOCTOR", "SYSTEM_ADMIN"], "village coverage summary"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const pagination = parsePaginationQuery(req);
        const result = await deps.supervisorService.getVillageCoverageSummary(actor, pagination);
        sendSuccess(req, res, result);
      } catch (err) {
        next(err);
      }
    }
  );

  // Default workflow: assign doctor to whole village
  router.post(
    "/doctor-assignments",
    deps.requireRoles(["SUPERVISOR", "SYSTEM_ADMIN"], "doctor village assignment"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const body = req.body as CreateDoctorVillageAssignmentInput;
        const created = await deps.supervisorService.assignDoctorToVillage(actor, body);
        sendSuccess(req, res, created, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/doctor-camps",
    deps.requireRoles(["SUPERVISOR", "SYSTEM_ADMIN"], "doctor camp assignment"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const body = req.body as CreateDoctorCampAssignmentInput;
        const created = await deps.supervisorService.scheduleDoctorCamp(actor, body);
        sendSuccess(req, res, created, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  // Exceptional workflow: individual critical patient visit when unable to safely travel to PHC
  router.post(
    "/individual-visit-requests",
    deps.requireRoles(
      ["SUPERVISOR", "DOCTOR", "SYSTEM_ADMIN"],
      "exceptional individual doctor visit request"
    ),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const body = req.body as CreateIndividualDoctorVisitRequestInput;
        const created = await deps.supervisorService.requestIndividualDoctorVisit(actor, body);
        sendSuccess(req, res, created, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/response-tasks",
    deps.requireRoles(["SUPERVISOR", "SYSTEM_ADMIN"], "response task creation"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const body = req.body as CreateResponseTaskInput;
        const created = await deps.supervisorService.createResponseTask(actor, body);
        sendSuccess(req, res, created, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    "/response-tasks/:taskId/status",
    deps.requireRoles(["SUPERVISOR", "SYSTEM_ADMIN"], "response task transition"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const taskId = String(req.params.taskId ?? "");
        const body = req.body as Omit<TransitionResponseTaskInput, "taskId">;
        const updated = await deps.supervisorService.transitionResponseTask(actor, {
          ...body,
          taskId,
        });
        sendSuccess(req, res, updated);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/advisories",
    deps.requireRoles(["SUPERVISOR", "SYSTEM_ADMIN"], "advisory broadcast"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const body = req.body as PublishAdvisoryInput;
        const created = await deps.supervisorService.publishAdvisory(actor, body);
        sendSuccess(req, res, created, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
