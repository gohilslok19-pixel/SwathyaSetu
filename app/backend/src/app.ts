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
import { createPortalRouter, invalidatePortalScopes } from "./modules/portal/portal.routes";
import { createReferralsRouter } from "./modules/referrals/referrals.routes";
import { createRulesRouter } from "./modules/rules/rules.routes";
import { createSupervisorRouter } from "./modules/supervisor/supervisor.routes";
import { createSyncRouter } from "./modules/sync/sync.routes";
import { createVisitsRouter } from "./modules/visits/visits.routes";
import { sendError } from "./shared/response";

function isSafeDevOrTunnelOrigin(origin: string): boolean {
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.startsWith("192.168.") ||
      host.startsWith("10.") ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    }
    return (
      parsed.protocol === "https:" &&
      (host.endsWith(".ngrok-free.app") ||
        host.endsWith(".ngrok-free.dev") ||
        host.endsWith(".ngrok.io") ||
        host.endsWith(".trycloudflare.com") ||
        host.endsWith(".devtunnels.ms") ||
        host.endsWith(".loca.lt") ||
        host.endsWith(".serveo.net"))
    );
  } catch {
    return false;
  }
}

/**
 * Builds the Express application with security headers, CORS, rate limiting,
 * correlation IDs, authentication/RBAC middleware, and modular /api/v1 routes.
 */
export function createApp(container: BackendContainer): Express {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (
          container.config.corsOrigins.includes("*") ||
          container.config.corsOrigins.includes(origin) ||
          (container.config.appEnv === "development" && isSafeDevOrTunnelOrigin(origin))
        ) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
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

  const portalL1Cache = new Map<string, { value: unknown; expiresAtMs: number }>();

  app.use(
    "/api/v1/sync",
    createSyncRouter({
      db: container.db,
      syncService: container.syncService,
      metrics: container.metrics,
      onBatchAccepted: async (actor) => {
        await invalidatePortalScopes(container.cache, portalL1Cache, [
          actor.userId,
          ...actor.assignedPhcIds,
        ]);
      },
      authenticate,
      requireRoles,
    })
  );

  app.use(
    "/api/v1/mobile",
    createMobileRouter({
      db: container.db,
      ruleRegistry: container.ruleRegistry,
      l1Cache: portalL1Cache,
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
      l1Cache: portalL1Cache,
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
