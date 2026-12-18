import type { DbTransaction } from "../connection/dbClient";
import type { AuditEventInput } from "../contracts/apiContracts";
import type { AuditRepository } from "./interfaces";

export class PostgresAuditRepository implements AuditRepository {
  async appendAuditEvent(tx: DbTransaction, event: AuditEventInput): Promise<void> {
    await tx.query(
      `INSERT INTO audit_events (
         actor_user_id, actor_role, action, entity_type, entity_id,
         reason, safe_metadata, correlation_id
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)`,
      [
        event.actorUserId,
        event.actorRole,
        event.action,
        event.entityType,
        event.entityId ?? null,
        event.reason ?? null,
        JSON.stringify(event.safeMetadata ?? {}),
        event.correlationId,
      ]
    );
  }

  async appendAccessDeniedEvent(
    tx: DbTransaction,
    params: {
      actorUserId: string | null;
      actorRole: string | null;
      attemptedResource: string;
      attemptedAction: string;
      denialReason: string;
      correlationId: string;
    }
  ): Promise<void> {
    await tx.query(
      `INSERT INTO access_denied_events (
         actor_user_id, actor_role, attempted_resource,
         attempted_action, denial_reason, correlation_id
       )
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        params.actorUserId,
        params.actorRole,
        params.attemptedResource,
        params.attemptedAction,
        params.denialReason,
        params.correlationId,
      ]
    );
  }
}
