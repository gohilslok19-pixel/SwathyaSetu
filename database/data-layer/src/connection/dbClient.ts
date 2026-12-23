import type { ActorContext } from "../contracts/common";

export interface QueryResultRow {
  [column: string]: unknown;
}

export interface QueryResult<T extends QueryResultRow = QueryResultRow> {
  rows: T[];
  rowCount: number;
}

/**
 * Minimal database execution interface decoupling repositories from pg/Supabase drivers.
 */
export interface DbClient {
  query<T extends QueryResultRow = QueryResultRow>(
    sql: string,
    params?: readonly unknown[]
  ): Promise<QueryResult<T>>;
}

export interface DbTransaction extends DbClient {
  readonly actor?: ActorContext;
}

export interface DatabaseHealthReport {
  status: "up" | "down";
  latencyMs: number;
  checkedAtUtc: string;
  pool?: {
    totalCount: number;
    idleCount: number;
    waitingCount: number;
  };
}

export interface DbTransactionManager {
  withAuthorizedTransaction<T>(
    actor: ActorContext,
    fn: (tx: DbTransaction) => Promise<T>
  ): Promise<T>;
  withSystemTransaction<T>(fn: (tx: DbTransaction) => Promise<T>): Promise<T>;
  checkDatabaseHealth(): Promise<DatabaseHealthReport>;
  close(): Promise<void>;
}
