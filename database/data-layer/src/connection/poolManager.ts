import { Pool, type PoolClient } from "pg";
import type { DatabaseConfig } from "../config/databaseConfig";
import type { ActorContext } from "../contracts/common";
import {
  AuthenticationError,
  mapPgErrorToAppError,
} from "../errors/databaseErrors";
import { isValidUuid } from "../validation/commonValidators";
import type {
  DatabaseHealthReport,
  DbTransaction,
  DbTransactionManager,
  QueryResult,
  QueryResultRow,
} from "./dbClient";

class PgTransactionClient implements DbTransaction {
  constructor(
    private readonly client: PoolClient,
    readonly actor?: ActorContext
  ) {}

  async query<T extends QueryResultRow = QueryResultRow>(
    sql: string,
    params: readonly unknown[] = []
  ): Promise<QueryResult<T>> {
    const result = await this.client.query<T>(sql, [...params]);
    return {
      rows: result.rows,
      rowCount: result.rowCount ?? result.rows.length,
    };
  }
}

/**
 * Conservative PostgreSQL connection pool manager compatible with Supabase direct
 * and transaction-pooled endpoints (uses transaction-scoped SET LOCAL / set_config).
 */
export class PgPoolManager implements DbTransactionManager {
  private readonly pool: Pool;

  constructor(private readonly config: DatabaseConfig) {
    this.pool = new Pool({
      connectionString: config.connectionString,
      max: config.poolMax,
      min: config.poolMin,
      connectionTimeoutMillis: config.connectionTimeoutMillis,
      idleTimeoutMillis: config.idleTimeoutMillis,
      query_timeout: config.statementTimeoutMs,
      ssl: config.sslEnabled
        ? {
            rejectUnauthorized: config.sslRejectUnauthorized,
            ...(config.sslCa ? { ca: config.sslCa } : {}),
          }
        : undefined,
      application_name: "swasthsetu-data-layer",
    });

    this.pool.on("error", () => {
      // Intentionally avoid logging connection strings or sensitive pool metadata.
    });
  }

  /**
   * Executes work inside a transaction with least-privilege RLS role and
   * verified actor identity bound via parameterized set_config().
   */
  async withAuthorizedTransaction<T>(
    actor: ActorContext,
    fn: (tx: DbTransaction) => Promise<T>
  ): Promise<T> {
    if (!isValidUuid(actor.userId)) {
      throw new AuthenticationError(
        "Valid authenticated user ID is required.",
        actor.correlationId
      );
    }

    let client: PoolClient | undefined;
    try {
      client = await this.pool.connect();
      if (this.config.useRlsAppRole) {
        await client.query("BEGIN; SET LOCAL ROLE swasthsetu_app;");
      } else {
        await client.query("BEGIN");
      }

      await client.query(
        "SELECT set_config('statement_timeout', $1, true), set_config('app.current_user_id', $2, true)",
        [String(this.config.statementTimeoutMs), actor.userId]
      );

      const tx = new PgTransactionClient(client, actor);
      const output = await fn(tx);
      await client.query("COMMIT");
      return output;
    } catch (error) {
      if (client) {
        await client.query("ROLLBACK").catch(() => undefined);
      }
      throw mapPgErrorToAppError(error, actor.correlationId);
    } finally {
      client?.release();
    }
  }

  /**
   * Executes system-level transactions (e.g., initial auth lookup or health check)
   * without setting an authenticated actor context.
   */
  async withSystemTransaction<T>(fn: (tx: DbTransaction) => Promise<T>): Promise<T> {
    let client: PoolClient | undefined;
    try {
      client = await this.pool.connect();
      if (this.config.useRlsAppRole) {
        await client.query("BEGIN; SET LOCAL ROLE swasthsetu_app;");
      } else {
        await client.query("BEGIN");
      }
      await client.query("SELECT set_config('statement_timeout', $1, true)", [
        String(this.config.statementTimeoutMs),
      ]);

      const tx = new PgTransactionClient(client);
      const output = await fn(tx);
      await client.query("COMMIT");
      return output;
    } catch (error) {
      if (client) {
        await client.query("ROLLBACK").catch(() => undefined);
      }
      throw mapPgErrorToAppError(error);
    } finally {
      client?.release();
    }
  }

  /**
   * Safe database connectivity check exposing neither credentials nor patient data.
   */
  async checkDatabaseHealth(): Promise<DatabaseHealthReport> {
    const start = Date.now();
    let client: PoolClient | undefined;
    try {
      client = await this.pool.connect();
      await client.query("SELECT 1 AS ok");
      return {
        status: "up",
        latencyMs: Date.now() - start,
        checkedAtUtc: new Date().toISOString(),
        pool: {
          totalCount: this.pool.totalCount,
          idleCount: this.pool.idleCount,
          waitingCount: this.pool.waitingCount,
        },
      };
    } catch {
      return {
        status: "down",
        latencyMs: Date.now() - start,
        checkedAtUtc: new Date().toISOString(),
        pool: {
          totalCount: this.pool.totalCount,
          idleCount: this.pool.idleCount,
          waitingCount: this.pool.waitingCount,
        },
      };
    } finally {
      client?.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
