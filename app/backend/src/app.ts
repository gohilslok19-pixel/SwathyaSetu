import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import type { BackendContainer } from "./container";
import { createAuthenticateMiddleware } from "./middleware/authenticate";
import { createRequireRoles } from "./middleware/authorize";
import { correlationIdMiddleware } from "./middleware/correlationId";
import { errorHandlerMiddleware } from "./middleware/errorHandler";
import { createRateLimiter } from "./middleware/rateLimiter";
import { requestLoggerMiddleware } from "./middleware/requestLogger";
import { createAlertsRouter } from "./modules/alerts/alerts.routes";
import { createAuthRouter } from "./modules/auth/auth.routes";
import { createHealthRouter } from "./modules/health/health.routes";
import { createMobileRouter } from "./modules/mobile/mobile.routes";
import { createOrgRouter } from "./modules/organization/org.routes";
import { createPatientsRouter } from "./modules/patients/patients.routes";
import { createPortalRouter } from "./modules/portal/portal.routes";
import { createReferralsRouter } from "./modules/referrals/referrals.routes";
import { createRulesRouter } from "./modules/rules/rules.routes";
import { createSupervisorRouter } from "./modules/supervisor/supervisor.routes";
import { createSyncRouter } from "./modules/sync/sync.routes";
import { createVisitsRouter } from "./modules/visits/visits.routes";
import { sendError } from "./shared/response";

/**
 * Builds the Express application with security headers, CORS, rate limiting,
 * correlation IDs, authentication/RBAC middleware, and modular /api/v1 routes.
 */
export function createApp(container: BackendContainer): Express {
  const app = express();

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(
    cors({
      origin: container.config.corsOrigins,
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: "256kb" }));
  app.use(correlationIdMiddleware);
  app.use(requestLoggerMiddleware);

  const apiLimiter = createRateLimiter({
    cache: container.cache,
    windowSeconds: container.config.rateLimitWindowSeconds,
    maxRequests: container.config.rateLimitMaxRequests,
  });

  const authenticate = createAuthenticateMiddleware({
    jwtSecret: container.config.jwtSecret,
    revocationStore: container.revocationStore,
    metrics: container.metrics,
  });

  const requireRoles = createRequireRoles({
    db: container.db,
    auditRepo: container.auditRepo,
    metrics: container.metrics,
  });

  // Liveness & readiness probes
  app.use(
    "/",
    createHealthRouter({
      db: container.db,
      cache: container.cache,
      metrics: container.metrics,
    })
  );

  // Versioned API v1 routes serving both Web (Doctor/Supervisor) and Mobile (ASHA)
  app.use("/api/v1", apiLimiter);

  app.use(
    "/api/v1/auth",
    createAuthRouter({
      config: container.config,
      authService: container.authService,
      authenticate,
    })
  );

  app.use(
    "/api/v1/org",
    createOrgRouter({
      db: container.db,
      authenticate,
    })
  );

  app.use(
    "/api/v1/patients",
    createPatientsRouter({
      db: container.db,
      patientRepo: container.patientRepo,
      clinicalService: container.clinicalService,
      authenticate,
      requireRoles,
    })
  );

  app.use(
    "/api/v1/visits",
    createVisitsRouter({
      db: container.db,
      visitRepo: container.visitRepo,
      authenticate,
      requireRoles,
    })
  );

  app.use(
    "/api/v1/referrals",
    createReferralsRouter({
      clinicalService: container.clinicalService,
      authenticate,
      requireRoles,
    })
  );

  app.use(
    "/api/v1/supervisor",
    createSupervisorRouter({
      supervisorService: container.supervisorService,
      authenticate,
      requireRoles,
    })
  );

  app.use(
    "/api/v1/sync",
    createSyncRouter({
      db: container.db,
      syncService: container.syncService,
      metrics: container.metrics,
      authenticate,
      requireRoles,
    })
  );

  app.use(
    "/api/v1/mobile",
    createMobileRouter({
      db: container.db,
      ruleRegistry: container.ruleRegistry,
      authenticate,
      requireRoles,
    })
  );

  app.use(
    "/api/v1/rules",
    createRulesRouter({
      ruleRegistry: container.ruleRegistry,
      appEnv: container.config.appEnv,
      authenticate,
      requireRoles,
    })
  );

  app.use(
    "/api/v1/alerts",
    createAlertsRouter({
      db: container.db,
      auditRepo: container.auditRepo,
      authenticate,
      requireRoles,
    })
  );

  app.use(
    "/api/v1",
    createPortalRouter({
      db: container.db,
      cache: container.cache,
      auditRepo: container.auditRepo,
      analyticsBridge: container.analyticsBridge,
      authenticate,
      requireRoles,
    })
  );

  app.use((req, res) => {
    sendError(req, res, 404, {
      code: "NOT_FOUND",
      message: "Requested API endpoint does not exist.",
      retryable: false,
    });
  });

  app.use(errorHandlerMiddleware);

  return app;
}
