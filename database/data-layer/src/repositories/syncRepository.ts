import type { DbTransaction } from "../connection/dbClient";
import type { SyncBatchItemAck, SyncBatchSubmitInput } from "../contracts/apiContracts";
import type { ActorContext } from "../contracts/common";
import type { SyncRepository } from "./interfaces";

interface ExistingBatchRow {
  [key: string]: unknown;
  id: string;
  status: string;
  item_count: number;
  accepted_count: number;
  rejected_count: number;
}

export class PostgresSyncRepository implements SyncRepository {
  async verifyActiveDevice(
    tx: DbTransaction,
    deviceUuid: string,
    userId: string
  ): Promise<{ deviceId: string } | null> {
    const res = await tx.query<{ id: string }>(
      `SELECT id
       FROM sync_device_registry
       WHERE device_uuid = $1
         AND assigned_user_id = $2
         AND is_active = true
         AND revoked_at IS NULL
       LIMIT 1`,
      [deviceUuid, userId]
    );
    return res.rows[0] ? { deviceId: res.rows[0].id } : null;
  }

  async findBatchByClientUuid(
    tx: DbTransaction,
    clientBatchUuid: string
  ): Promise<{
    id: string;
    status: string;
    itemCount: number;
    acceptedCount: number;
    rejectedCount: number;
  } | null> {
    const res = await tx.query<ExistingBatchRow>(
      `SELECT id, status, item_count, accepted_count, rejected_count
       FROM sync_batches
       WHERE client_batch_uuid = $1
       LIMIT 1`,
      [clientBatchUuid]
    );
    const row = res.rows[0];
    if (!row) return null;

    return {
      id: row.id,
      status: row.status,
      itemCount: row.item_count,
      acceptedCount: row.accepted_count,
      rejectedCount: row.rejected_count,
    };
  }

  async createSyncBatch(
    tx: DbTransaction,
    actor: ActorContext,
    deviceId: string,
    input: SyncBatchSubmitInput
  ): Promise<{ batchId: string }> {
    const res = await tx.query<{ id: string }>(
      `INSERT INTO sync_batches (
         client_batch_uuid, device_id, user_id, client_app_version,
         batch_created_at, status, item_count, correlation_id
       )
       VALUES ($1, $2, $3, $4, $5, 'PROCESSING', $6, $7)
       RETURNING id`,
      [
        input.clientBatchUuid,
        deviceId,
        actor.userId,
        input.clientAppVersion,
        input.batchCreatedAtUtc,
        input.items.length,
        actor.correlationId,
      ]
    );
    return { batchId: res.rows[0]!.id };
  }

  async recordSyncItemResult(
    tx: DbTransaction,
    batchId: string,
    userId: string,
    ack: SyncBatchItemAck
  ): Promise<void> {
    await tx.query(
      `INSERT INTO sync_items (
         batch_id, user_id, entity_type, client_event_uuid, target_entity_id,
         status, error_category, error_code, error_message_safe, retryable, processed_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, now())
       ON CONFLICT (entity_type, client_event_uuid) DO NOTHING`,
      [
        batchId,
        userId,
        ack.entityType,
        ack.clientEventUuid,
        ack.targetEntityId ?? null,
        ack.status,
        ack.errorCategory ?? null,
        ack.errorCode ?? null,
        ack.errorMessageSafe ?? null,
        ack.retryable,
      ]
    );
  }

  async finalizeSyncBatch(
    tx: DbTransaction,
    batchId: string,
    status: "COMPLETED" | "PARTIAL_SUCCESS" | "FAILED",
    acceptedCount: number,
    rejectedCount: number
  ): Promise<void> {
    await tx.query(
      `UPDATE sync_batches
       SET status = $2::sync_batch_status,
           accepted_count = $3,
           rejected_count = $4,
           completed_at = now()
       WHERE id = $1`,
      [batchId, status, acceptedCount, rejectedCount]
    );
  }

  async recordSyncErrorEvent(
    tx: DbTransaction,
    params: {
      batchId: string;
      userId: string;
      errorCategory: string;
      errorCode: string;
      safeMessage: string;
      correlationId: string;
    }
  ): Promise<void> {
    await tx.query(
      `INSERT INTO sync_error_events (
         batch_id, user_id, error_category, error_code, safe_diagnostic_message, correlation_id
       )
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        params.batchId,
        params.userId,
        params.errorCategory,
        params.errorCode,
        params.safeMessage,
        params.correlationId,
      ]
    );
  }
}
