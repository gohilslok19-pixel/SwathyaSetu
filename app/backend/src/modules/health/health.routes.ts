import { Router } from "express";
import type {
  DatabaseMetricsCollector,
  DbTransactionManager,
  ReadinessReport,
  RedisCacheService,
} from "@swasthsetu/data-layer";
import { sendSuccess } from "../../shared/response";

export function createHealthRouter(deps: {
  db: DbTransactionManager;
  cache: RedisCacheService;
  metrics: DatabaseMetricsCollector;
}): Router {
  const router = Router();

  router.get("/health", (req, res) => {
    sendSuccess(req, res, {
      service: "swasthsetu-backend",
      status: "ok",
    });
  });

  router.get("/ready", async (req, res) => {
    const [database, cache] = await Promise.all([
      deps.db.checkDatabaseHealth(),
      deps.cache.healthCheck(),
    ]);

    const report: ReadinessReport = {
      // Redis is optional cache; only PostgreSQL unavailability marks readiness false.
      ready: database.status === "up",
      database,
      cache,
      metrics: deps.metrics.snapshot(),
    };

    const statusCode = report.ready ? 200 : 503;
    sendSuccess(req, res, report, statusCode);
  });

  return router;
}
