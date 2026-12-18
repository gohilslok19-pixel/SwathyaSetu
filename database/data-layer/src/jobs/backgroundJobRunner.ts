import type { DbTransaction, DbTransactionManager } from "../connection/dbClient";
import type { ActorContext } from "../contracts/common";
import { AuthorizationError, ValidationError } from "../errors/databaseErrors";
import { assertNonEmptyString, assertUuid } from "../validation/commonValidators";

export type JobStatus = "QUEUED" | "RUNNING" | "SUCCEEDED" | "FAILED" | "DEAD_LETTER";

export interface ReportJobInput {
  jobType:
    | "VILLAGE_AGGREGATE_REPORT"
    | "COVERAGE_SNAPSHOT_REFRESH"
    | "SYNC_ERROR_RECONCILIATION"
    | "NOTIFICATION_DISPATCH";
  scopeEntityType: "ORGANIZATION" | "PHC" | "VILLAGE" | "SYSTEM";
  scopeEntityId?: string;
  parameters?: Record<string, unknown>;
  idempotencyKey?: string;
  maxAttempts?: number;
}

export interface ClaimedReportJob {
  id: string;
  jobType: string;
  requestedBy: string;
  scopeEntityType: string;
  scopeEntityId: string | null;
  parameters: Record<string, unknown>;
  attemptCount: number;
  maxAttempts: number;
}

export function computeExponentialBackoffMs(
  attemptCount: number,
  baseDelayMs = 5000,
  maxDelayMs = 300000
): number {
  const safeAttempt = Math.max(1, attemptCount);
  const delay = baseDelayMs * Math.pow(2, safeAttempt - 1);
  return Math.min(delay, maxDelayMs);
}

/**
 * PostgreSQL-backed persistent background job runner supporting SKIP LOCKED claiming,
 * exponential backoff retries, dead-letter handling, and retention dry-runs.
 */
export class BackgroundJobService {
  constructor(private readonly db: DbTransactionManager) {}

  async enqueueJob(
    actor: ActorContext,
    input: ReportJobInput
  ): Promise<{ jobId: string; deduplicated: boolean }> {
    const jobType = assertNonEmptyString(input.jobType, "jobType", 64);
    const maxAttempts = input.maxAttempts ?? 3;
    if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 10) {
      throw new ValidationError("maxAttempts must be between 1 and 10.");
    }

    return this.db.withAuthorizedTransaction(actor, async (tx) => {
      if (input.idempotencyKey) {
        const existing = await tx.query<{ id: string }>(
          `SELECT id FROM report_jobs WHERE idempotency_key = $1 LIMIT 1`,
          [input.idempotencyKey.trim()]
        );
        if (existing.rows[0]) {
          return { jobId: existing.rows[0].id, deduplicated: true };
        }
      }

      const res = await tx.query<{ id: string }>(
        `INSERT INTO report_jobs (
           job_type, requested_by, scope_entity_type, scope_entity_id,
           parameters, idempotency_key, current_status, max_attempts
         )
         VALUES ($1, $2, $3, $4, $5::jsonb, $6, 'QUEUED', $7)
         RETURNING id`,
        [
          jobType,
          actor.userId,
          input.scopeEntityType,
          input.scopeEntityId ? assertUuid(input.scopeEntityId, "scopeEntityId") : null,
          JSON.stringify(input.parameters ?? {}),
          input.idempotencyKey?.trim() || null,
          maxAttempts,
        ]
      );

      const jobId = res.rows[0]!.id;
      await tx.query(
        `INSERT INTO report_job_status (report_job_id, status, detail_message)
         VALUES ($1, 'QUEUED', 'Job enqueued')`,
        [jobId]
      );

      return { jobId, deduplicated: false };
    });
  }

  async claimNextJob(tx: DbTransaction): Promise<ClaimedReportJob | null> {
    const res = await tx.query<{
      [key: string]: unknown;
      id: string;
      job_type: string;
      requested_by: string;
      scope_entity_type: string;
      scope_entity_id: string | null;
      parameters: Record<string, unknown>;
      attempt_count: number;
      max_attempts: number;
    }>(
      `WITH next_job AS (
         SELECT id
         FROM report_jobs
         WHERE current_status IN ('QUEUED', 'FAILED')
           AND (next_retry_at IS NULL OR next_retry_at <= now())
         ORDER BY created_at ASC
         FOR UPDATE SKIP LOCKED
         LIMIT 1
       )
       UPDATE report_jobs rj
       SET current_status = 'RUNNING',
           attempt_count = rj.attempt_count + 1
       FROM next_job
       WHERE rj.id = next_job.id
       RETURNING rj.id, rj.job_type, rj.requested_by, rj.scope_entity_type,
                 rj.scope_entity_id, rj.parameters, rj.attempt_count, rj.max_attempts`
    );

    const row = res.rows[0];
    if (!row) return null;

    await tx.query(
      `INSERT INTO report_job_status (report_job_id, status, detail_message)
       VALUES ($1, 'RUNNING', $2)`,
      [row.id, `Attempt ${row.attempt_count} of ${row.max_attempts}`]
    );

    return {
      id: row.id,
      jobType: row.job_type,
      requestedBy: row.requested_by,
      scopeEntityType: row.scope_entity_type,
      scopeEntityId: row.scope_entity_id,
      parameters: row.parameters ?? {},
      attemptCount: row.attempt_count,
      maxAttempts: row.max_attempts,
    };
  }

  async markJobSucceeded(
    tx: DbTransaction,
    jobId: string,
    outputReportId?: string
  ): Promise<void> {
    await tx.query(
      `UPDATE report_jobs
       SET current_status = 'SUCCEEDED',
           next_retry_at = NULL,
           output_report_id = COALESCE($2, output_report_id)
       WHERE id = $1`,
      [assertUuid(jobId, "jobId"), outputReportId ? assertUuid(outputReportId, "outputReportId") : null]
    );

    await tx.query(
      `INSERT INTO report_job_status (report_job_id, status, detail_message)
       VALUES ($1, 'SUCCEEDED', 'Completed successfully')`,
      [jobId]
    );
  }

  async markJobFailedWithBackoff(
    tx: DbTransaction,
    job: Pick<ClaimedReportJob, "id" | "attemptCount" | "maxAttempts">,
    safeDetail: string
  ): Promise<JobStatus> {
    const isDeadLetter = job.attemptCount >= job.maxAttempts;
    const nextStatus: JobStatus = isDeadLetter ? "DEAD_LETTER" : "FAILED";
    const delayMs = computeExponentialBackoffMs(job.attemptCount);
    const nextRetryAt = isDeadLetter ? null : new Date(Date.now() + delayMs).toISOString();

    await tx.query(
      `UPDATE report_jobs
       SET current_status = $2::job_status,
           next_retry_at = $3
       WHERE id = $1`,
      [assertUuid(job.id, "jobId"), nextStatus, nextRetryAt]
    );

    await tx.query(
      `INSERT INTO report_job_status (report_job_id, status, detail_message)
       VALUES ($1, $2::job_status, $3)`,
      [job.id, nextStatus, safeDetail.slice(0, 300)]
    );

    return nextStatus;
  }

  /**
   * Records a retention evaluation job. Forces dry-run unless policyApproved is true.
   * Never deletes historical medical records on account deactivation.
   */
  async runRetentionEvaluation(
    actor: ActorContext,
    params: {
      policyDomain: string;
      retentionDays?: number;
      policyApproved: boolean;
      dryRun: boolean;
    }
  ): Promise<{ retentionJobId: string; effectiveDryRun: boolean }> {
    if (!actor.roles.includes("SYSTEM_ADMIN")) {
      throw new AuthorizationError(
        "Only SYSTEM_ADMIN may execute retention policy jobs.",
        actor.correlationId
      );
    }

    const effectiveDryRun = params.policyApproved ? params.dryRun : true;

    return this.db.withAuthorizedTransaction(actor, async (tx) => {
      const res = await tx.query<{ id: string }>(
        `INSERT INTO retention_jobs (
           policy_domain, retention_days, policy_approved, status,
           dry_run, executed_by, started_at, completed_at
         )
         VALUES ($1, $2, $3, 'SUCCEEDED', $4, $5, now(), now())
         RETURNING id`,
        [
          assertNonEmptyString(params.policyDomain, "policyDomain", 64),
          params.retentionDays ?? null,
          params.policyApproved,
          effectiveDryRun,
          actor.userId,
        ]
      );

      return { retentionJobId: res.rows[0]!.id, effectiveDryRun };
    });
  }
}
