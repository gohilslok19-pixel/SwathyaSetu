import type { CacheHealthReport } from "../cache/redisCacheService";
import type { DatabaseHealthReport } from "../connection/dbClient";

export interface DatabaseMetricsSnapshot {
  dbQueryCount: number;
  dbFailureCount: number;
  avgQueryLatencyMs: number;
  syncBatchesProcessed: number;
  syncItemsAccepted: number;
  syncItemsRejected: number;
  backgroundJobsFailed: number;
  authFailures: number;
  accessDeniedCount: number;
  capturedAtUtc: string;
}

export interface ReadinessReport {
  ready: boolean;
  database: DatabaseHealthReport;
  cache: CacheHealthReport;
  metrics: DatabaseMetricsSnapshot;
}

/**
 * Lightweight structured observability collector tracking database, sync,
 * cache, and authorization metrics without logging sensitive patient data.
 */
export class DatabaseMetricsCollector {
  private dbQueryCount = 0;
  private dbFailureCount = 0;
  private totalQueryLatencyMs = 0;
  private syncBatchesProcessed = 0;
  private syncItemsAccepted = 0;
  private syncItemsRejected = 0;
  private backgroundJobsFailed = 0;
  private authFailures = 0;
  private accessDeniedCount = 0;

  recordDbQuery(latencyMs: number, succeeded: boolean): void {
    this.dbQueryCount += 1;
    this.totalQueryLatencyMs += Math.max(0, latencyMs);
    if (!succeeded) {
      this.dbFailureCount += 1;
    }
  }

  recordSyncBatch(accepted: number, rejected: number): void {
    this.syncBatchesProcessed += 1;
    this.syncItemsAccepted += Math.max(0, accepted);
    this.syncItemsRejected += Math.max(0, rejected);
  }

  recordJobFailure(): void {
    this.backgroundJobsFailed += 1;
  }

  recordAuthFailure(): void {
    this.authFailures += 1;
  }

  recordAccessDenied(): void {
    this.accessDeniedCount += 1;
  }

  snapshot(): DatabaseMetricsSnapshot {
    return {
      dbQueryCount: this.dbQueryCount,
      dbFailureCount: this.dbFailureCount,
      avgQueryLatencyMs:
        this.dbQueryCount > 0 ? Math.round(this.totalQueryLatencyMs / this.dbQueryCount) : 0,
      syncBatchesProcessed: this.syncBatchesProcessed,
      syncItemsAccepted: this.syncItemsAccepted,
      syncItemsRejected: this.syncItemsRejected,
      backgroundJobsFailed: this.backgroundJobsFailed,
      authFailures: this.authFailures,
      accessDeniedCount: this.accessDeniedCount,
      capturedAtUtc: new Date().toISOString(),
    };
  }
}
