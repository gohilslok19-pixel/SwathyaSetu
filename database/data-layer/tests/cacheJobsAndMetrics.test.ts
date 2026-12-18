import assert from "node:assert/strict";
import test from "node:test";
import { CacheKeys, RedisCacheService, type RedisDriverLike } from "../src/cache/redisCacheService";
import type { ActorContext } from "../src/contracts/common";
import { AuthorizationError, ValidationError } from "../src/errors/databaseErrors";
import { BackgroundJobService, computeExponentialBackoffMs } from "../src/jobs/backgroundJobRunner";
import { DatabaseMetricsCollector } from "../src/observability/metricsCollector";
import { MockDbTransactionManager } from "./mockDb";

const ADMIN_ACTOR: ActorContext = {
  userId: "00000000-0000-4000-8000-000000000001",
  roles: ["SYSTEM_ADMIN"],
  assignedPhcIds: [],
  assignedVillageIds: [],
  correlationId: "corr-admin-1",
};

const DOCTOR_ACTOR: ActorContext = {
  userId: "00000000-0000-4000-8000-000000000101",
  roles: ["DOCTOR"],
  assignedPhcIds: ["00000000-0000-4000-9000-000000000010"],
  assignedVillageIds: [],
  correlationId: "corr-doc-1",
};

test("RedisCacheService fails open when unconfigured or failing, and blocks sensitive patient keys", async () => {
  const unconfigured = new RedisCacheService(null);
  assert.equal(await unconfigured.get(CacheKeys.doctorDashboard("phc-1", "2026-12-16")), null);
  assert.equal(await unconfigured.set(CacheKeys.villageSummary("vil-1", "2026-12-16"), { total: 5 }), false);
  const rl = await unconfigured.incrementRateLimit("rate:login:ip", 60, 10);
  assert.equal(rl.allowed, true);
  assert.equal(rl.degraded, true);

  await assert.rejects(
    () => unconfigured.set("patient:12345", { name: "Blocked" }),
    ValidationError
  );

  const failingDriver: RedisDriverLike = {
    get: async () => {
      throw new Error("Connection reset");
    },
    set: async () => {
      throw new Error("Connection reset");
    },
    del: async () => {},
    incrWithExpiry: async () => {
      throw new Error("Timeout");
    },
    ping: async () => {
      throw new Error("Down");
    },
  };

  const failingCache = new RedisCacheService(failingDriver, { maxRetries: 0 });
  assert.equal(await failingCache.get(CacheKeys.userPermissions("user-1")), null);
  const health = await failingCache.healthCheck();
  assert.equal(health.configured, true);
  assert.equal(health.available, false);
});

test("BackgroundJobService handles backoff, DEAD_LETTER transition, and safe retention dry-run", async () => {
  assert.equal(computeExponentialBackoffMs(1, 5000), 5000);
  assert.equal(computeExponentialBackoffMs(2, 5000), 10000);
  assert.equal(computeExponentialBackoffMs(10, 5000, 60000), 60000);

  const db = new MockDbTransactionManager((sql) => {
    if (sql.includes("INSERT INTO retention_jobs")) {
      return { rowCount: 1, rows: [{ id: "00000000-0000-4000-9000-000000000950" }] };
    }
    return { rowCount: 1, rows: [] };
  });

  const jobService = new BackgroundJobService(db);

  await db.withSystemTransaction(async (tx) => {
    const status1 = await jobService.markJobFailedWithBackoff(
      tx,
      { id: "00000000-0000-4000-9000-000000000901", attemptCount: 1, maxAttempts: 3 },
      "Temporary timeout"
    );
    assert.equal(status1, "FAILED");

    const statusFinal = await jobService.markJobFailedWithBackoff(
      tx,
      { id: "00000000-0000-4000-9000-000000000901", attemptCount: 3, maxAttempts: 3 },
      "Max attempts exceeded"
    );
    assert.equal(statusFinal, "DEAD_LETTER");
  });

  // Non-admin cannot trigger retention jobs
  await assert.rejects(
    () =>
      jobService.runRetentionEvaluation(DOCTOR_ACTOR, {
        policyDomain: "SYNC_DIAGNOSTICS",
        policyApproved: false,
        dryRun: false,
      }),
    AuthorizationError
  );

  // Unapproved policy forces effectiveDryRun = true
  const ret = await jobService.runRetentionEvaluation(ADMIN_ACTOR, {
    policyDomain: "SYNC_DIAGNOSTICS",
    retentionDays: 90,
    policyApproved: false,
    dryRun: false,
  });
  assert.equal(ret.effectiveDryRun, true);
});

test("DatabaseMetricsCollector summarizes counts and averages accurately", () => {
  const metrics = new DatabaseMetricsCollector();
  metrics.recordDbQuery(10, true);
  metrics.recordDbQuery(30, false);
  metrics.recordSyncBatch(8, 2);
  metrics.recordJobFailure();
  metrics.recordAuthFailure();
  metrics.recordAccessDenied();

  const snap = metrics.snapshot();
  assert.equal(snap.dbQueryCount, 2);
  assert.equal(snap.dbFailureCount, 1);
  assert.equal(snap.avgQueryLatencyMs, 20);
  assert.equal(snap.syncBatchesProcessed, 1);
  assert.equal(snap.syncItemsAccepted, 8);
  assert.equal(snap.syncItemsRejected, 2);
  assert.equal(snap.backgroundJobsFailed, 1);
  assert.equal(snap.authFailures, 1);
  assert.equal(snap.accessDeniedCount, 1);
});
