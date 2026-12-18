import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import type { UserRole } from "@swasthsetu/data-layer";
import type { ScreeningVisitInput } from "@swasthsetu/rule-engine";
import { sendSuccess } from "../../shared/response";
import type { RuleRegistryService } from "./rules.service";

export function createRulesRouter(deps: {
  ruleRegistry: RuleRegistryService;
  appEnv: string;
  authenticate: (req: Request, res: Response, next: NextFunction) => Promise<void>;
  requireRoles: (
    roles: readonly UserRole[],
    label: string
  ) => (req: Request, res: Response, next: NextFunction) => Promise<void>;
}): Router {
  const router = Router();
  router.use(deps.authenticate);

  router.get(
    "/active",
    deps.requireRoles(
      ["ASHA_WORKER", "DOCTOR", "SUPERVISOR", "SYSTEM_ADMIN"],
      "clinical rule bundle status"
    ),
    async (req, res, next) => {
      try {
        const deviceVersion = req.query.deviceVersion
          ? String(req.query.deviceVersion)
          : undefined;
        const deviceChecksum = req.query.deviceChecksum
          ? String(req.query.deviceChecksum)
          : undefined;
        const active = deps.ruleRegistry.getActiveBundle();
        const freshness = deps.ruleRegistry.checkFreshness(deviceVersion, deviceChecksum);

        sendSuccess(req, res, {
          hasActiveRuleSet: active !== null,
          activeRuleSet: active,
          draftReferenceVersion: deps.ruleRegistry.getLatestDraftOrActive().ruleVersion,
          freshness,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/evaluate",
    deps.requireRoles(["ASHA_WORKER", "DOCTOR", "SYSTEM_ADMIN"], "screening risk evaluation"),
    async (req, res, next) => {
      try {
        const body = req.body as {
          visit: ScreeningVisitInput;
          evaluationMode?: "PRODUCTION_CLINICAL" | "SANDBOX_PREVIEW";
          evaluationSource?: "LOCAL_DEVICE" | "SERVER";
          deviceRuleVersion?: string;
          deviceChecksum?: string;
        };

        const requestedMode = body.evaluationMode ?? "PRODUCTION_CLINICAL";
        const effectiveMode =
          requestedMode === "SANDBOX_PREVIEW" && deps.appEnv !== "production"
            ? "SANDBOX_PREVIEW"
            : "PRODUCTION_CLINICAL";

        const result = deps.ruleRegistry.evaluateVisit({
          visit: body.visit,
          evaluationMode: effectiveMode,
          evaluationSource: body.evaluationSource ?? "SERVER",
          deviceRuleVersion: body.deviceRuleVersion,
          deviceChecksum: body.deviceChecksum,
        });

        sendSuccess(req, res, result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/approve",
    deps.requireRoles(["DOCTOR", "SYSTEM_ADMIN"], "clinical rule approval"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const body = req.body as {
          reviewerName?: string;
          ruleVersion?: string;
          medicalRegistrationRef?: string;
        };

        const approved = await deps.ruleRegistry.approveVersion(
          actor,
          body.reviewerName?.trim() || "PHC Medical Officer",
          body.ruleVersion,
          body.medicalRegistrationRef
        );

        sendSuccess(req, res, approved);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/activate",
    deps.requireRoles(["DOCTOR", "SYSTEM_ADMIN"], "clinical rule activation"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const body = req.body as {
          reviewerName?: string;
          ruleVersion: string;
          effectiveUntilUtc?: string | null;
        };

        const active = await deps.ruleRegistry.activateVersion(
          actor,
          body.reviewerName?.trim() || "PHC Medical Officer",
          body.ruleVersion,
          body.effectiveUntilUtc ?? null
        );

        sendSuccess(req, res, active);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
