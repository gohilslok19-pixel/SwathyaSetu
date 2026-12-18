import type { DbTransaction, DbTransactionManager } from "../connection/dbClient";
import type {
  CreateHouseholdInput,
  CreateHouseholdMemberInput,
  RecordHealthVisitInput,
  SyncBatchItemAck,
  SyncBatchItemInput,
  SyncBatchResult,
  SyncBatchSubmitInput,
} from "../contracts/apiContracts";
import type { ActorContext } from "../contracts/common";
import { AuthorizationError, ConflictError, mapPgErrorToAppError, ValidationError } from "../errors/databaseErrors";
import type {
  AuditRepository,
  PatientRepository,
  SyncRepository,
  VisitRepository,
} from "../repositories/interfaces";
import { validateSyncBatchSubmitInput } from "../validation/domainValidators";
import { requireAnyRole, requireVillageScope } from "./authorizationGuard";

/**
 * Idempotent, partial-success offline synchronization processor.
 * Uses PostgreSQL SAVEPOINTs per item so one rejected/unauthorized item does not
 * discard valid items in the same batch.
 */
export class OfflineSyncService {
  constructor(
    private readonly db: DbTransactionManager,
    private readonly syncRepo: SyncRepository,
    private readonly patientRepo: PatientRepository,
    private readonly visitRepo: VisitRepository,
    private readonly auditRepo: AuditRepository
  ) {}

  async processBatch(
    actor: ActorContext,
    rawInput: SyncBatchSubmitInput
  ): Promise<SyncBatchResult> {
    const actingRole = requireAnyRole(
      actor,
      ["ASHA_WORKER", "SYSTEM_ADMIN"],
      "offline sync batch"
    );
    const input = validateSyncBatchSubmitInput(rawInput);

    return this.db.withAuthorizedTransaction(actor, async (tx) => {
      const device = await this.syncRepo.verifyActiveDevice(tx, input.deviceUuid, actor.userId);
      if (!device) {
        throw new AuthorizationError(
          "Registered active device not found for this worker.",
          actor.correlationId
        );
      }

      const existingBatch = await this.syncRepo.findBatchByClientUuid(tx, input.clientBatchUuid);
      if (existingBatch) {
        return {
          batchId: existingBatch.id,
          clientBatchUuid: input.clientBatchUuid,
          status:
            existingBatch.status === "PARTIAL_SUCCESS"
              ? "PARTIAL_SUCCESS"
              : existingBatch.status === "FAILED"
                ? "FAILED"
                : "COMPLETED",
          itemCount: existingBatch.itemCount,
          acceptedCount: existingBatch.acceptedCount,
          rejectedCount: existingBatch.rejectedCount,
          acks: [],
        };
      }

      const { batchId } = await this.syncRepo.createSyncBatch(tx, actor, device.deviceId, input);
      const acks: SyncBatchItemAck[] = [];
      let acceptedCount = 0;
      let rejectedCount = 0;

      for (let i = 0; i < input.items.length; i += 1) {
        const item = input.items[i]!;
        const savepointName = `sp_sync_item_${i}`;
        await tx.query(`SAVEPOINT ${savepointName}`);

        try {
          const targetId = await this.applyItem(tx, actor, batchId, item);
          await tx.query(`RELEASE SAVEPOINT ${savepointName}`);

          const ack: SyncBatchItemAck = {
            clientEventUuid: item.clientEventUuid,
            entityType: item.entityType,
            status: "ACCEPTED",
            targetEntityId: targetId,
            retryable: false,
          };
          acks.push(ack);
          acceptedCount += 1;
          await this.syncRepo.recordSyncItemResult(tx, batchId, actor.userId, ack);
        } catch (err) {
          await tx.query(`ROLLBACK TO SAVEPOINT ${savepointName}`);
          const appErr = mapPgErrorToAppError(err, actor.correlationId);
          const status =
            appErr instanceof ConflictError
              ? "CONFLICT"
              : appErr.retryable
                ? "RETRYABLE_ERROR"
                : "REJECTED";

          const ack: SyncBatchItemAck = {
            clientEventUuid: item.clientEventUuid,
            entityType: item.entityType,
            status,
            errorCategory: appErr.code,
            errorCode: appErr.code,
            errorMessageSafe: appErr.message,
            retryable: appErr.retryable,
          };
          acks.push(ack);
          rejectedCount += 1;

          await this.syncRepo.recordSyncItemResult(tx, batchId, actor.userId, ack);
          await this.syncRepo.recordSyncErrorEvent(tx, {
            batchId,
            userId: actor.userId,
            errorCategory: appErr.code,
            errorCode: appErr.code,
            safeMessage: appErr.message,
            correlationId: actor.correlationId,
          });
        }
      }

      const batchStatus: "COMPLETED" | "PARTIAL_SUCCESS" | "FAILED" =
        rejectedCount === 0
          ? "COMPLETED"
          : acceptedCount > 0
            ? "PARTIAL_SUCCESS"
            : "FAILED";

      await this.syncRepo.finalizeSyncBatch(tx, batchId, batchStatus, acceptedCount, rejectedCount);

      await this.auditRepo.appendAuditEvent(tx, {
        actorUserId: actor.userId,
        actorRole: actingRole,
        action: "SYNC_BATCH_PROCESSED",
        entityType: "SYNC_BATCH",
        entityId: batchId,
        safeMetadata: {
          batchStatus,
          itemCount: input.items.length,
          acceptedCount,
          rejectedCount,
        },
        correlationId: actor.correlationId,
      });

      return {
        batchId,
        clientBatchUuid: input.clientBatchUuid,
        status: batchStatus,
        itemCount: input.items.length,
        acceptedCount,
        rejectedCount,
        acks,
      };
    });
  }

  private async applyItem(
    tx: DbTransaction,
    actor: ActorContext,
    batchId: string,
    item: SyncBatchItemInput
  ): Promise<string> {
    const payload = item.payload;

    switch (item.entityType) {
      case "HOUSEHOLD": {
        const hhInput = payload as unknown as CreateHouseholdInput;
        requireVillageScope(actor, hhInput.villageId);
        const created = await this.patientRepo.createHousehold(tx, actor, {
          ...hhInput,
          clientGeneratedUuid: hhInput.clientGeneratedUuid ?? item.clientEventUuid,
        });
        return created.id;
      }

      case "HOUSEHOLD_MEMBER": {
        const memInput = payload as unknown as CreateHouseholdMemberInput;
        requireVillageScope(actor, memInput.villageId);
        const created = await this.patientRepo.createHouseholdMember(tx, actor, {
          ...memInput,
          clientGeneratedUuid: memInput.clientGeneratedUuid ?? item.clientEventUuid,
        });
        return created.id;
      }

      case "HEALTH_VISIT": {
        const visitInput = payload as unknown as RecordHealthVisitInput;
        requireVillageScope(actor, visitInput.villageId);
        const result = await this.visitRepo.recordVisitWithEvaluation(tx, actor, {
          ...visitInput,
          clientEventUuid: item.clientEventUuid,
          syncBatchId: batchId,
        });
        return result.visit.id;
      }

      default:
        throw new ValidationError(
          `Sync handler for entityType ${item.entityType} requires explicit payload mapping.`
        );
    }
  }
}
