import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import type {
  DatabaseMetricsCollector,
  DbTransactionManager,
  OfflineSyncService,
  SyncBatchSubmitInput,
  UserRole,
} from "@swasthsetu/data-layer";
import { parsePaginationQuery, sendSuccess } from "../../shared/response";

export function createSyncRouter(deps: {
  db: DbTransactionManager;
  syncService: OfflineSyncService;
  metrics: DatabaseMetricsCollector;
  onBatchAccepted?: (actor: { userId: string; assignedPhcIds: readonly string[] }) => Promise<void> | void;
  authenticate: (req: Request, res: Response, next: NextFunction) => Promise<void>;
  requireRoles: (
    roles: readonly UserRole[],
    label: string
  ) => (req: Request, res: Response, next: NextFunction) => Promise<void>;
}): Router {
  const router = Router();
  router.use(deps.authenticate);

  /**
   * Idempotent offline batch sync endpoint for Android ASHA app.
   * Returns per-item acknowledgments and supports partial success.
   */
  router.post(
    "/batches",
    deps.requireRoles(["ASHA_WORKER", "SYSTEM_ADMIN"], "offline sync batch submission"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const body = req.body as SyncBatchSubmitInput;
        const result = await deps.syncService.processBatch(actor, body);
        deps.metrics.recordSyncBatch(result.acceptedCount, result.rejectedCount);
        if (result.acceptedCount > 0 && deps.onBatchAccepted) {
          await deps.onBatchAccepted({
            userId: actor.userId,
            assignedPhcIds: actor.assignedPhcIds,
          });
        }
        sendSuccess(req, res, result, 200);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    "/batches",
    deps.requireRoles(["ASHA_WORKER", "SUPERVISOR", "SYSTEM_ADMIN"], "sync batch history"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const { page, pageSize } = parsePaginationQuery(req);
        const offset = (page - 1) * pageSize;

        const batches = await deps.db.withAuthorizedTransaction(actor, async (tx) => {
          const resRows = await tx.query(
            `SELECT id, client_batch_uuid, user_id, client_app_version,
                    batch_created_at, received_at, status, item_count,
                    accepted_count, rejected_count, completed_at
             FROM sync_batches
             ORDER BY received_at DESC
             LIMIT $1 OFFSET $2`,
            [pageSize, offset]
          );
          return resRows.rows;
        });

        sendSuccess(req, res, { items: batches, page, pageSize });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
