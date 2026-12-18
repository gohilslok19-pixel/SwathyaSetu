import type {
  DatabaseHealthReport,
  DbTransaction,
  DbTransactionManager,
  QueryResult,
  QueryResultRow,
} from "../src/connection/dbClient";
import type { ActorContext } from "../src/contracts/common";

export interface RecordedQuery {
  sql: string;
  params: readonly unknown[];
}

export type QueryHandler = (
  sql: string,
  params: readonly unknown[]
) => QueryResult<QueryResultRow>;

export class MockDbTransactionManager implements DbTransactionManager {
  readonly queries: RecordedQuery[] = [];
  readonly actorsSeen: ActorContext[] = [];
  committedCount = 0;
  rolledBackCount = 0;

  constructor(private readonly handler: QueryHandler) {}

  async withAuthorizedTransaction<T>(
    actor: ActorContext,
    fn: (tx: DbTransaction) => Promise<T>
  ): Promise<T> {
    this.actorsSeen.push(actor);
    const tx: DbTransaction = {
      actor,
      query: async <R extends QueryResultRow = QueryResultRow>(
        sql: string,
        params: readonly unknown[] = []
      ): Promise<QueryResult<R>> => {
        this.queries.push({ sql, params });
        return this.handler(sql, params) as QueryResult<R>;
      },
    };

    try {
      const result = await fn(tx);
      this.committedCount += 1;
      return result;
    } catch (error) {
      this.rolledBackCount += 1;
      throw error;
    }
  }

  async withSystemTransaction<T>(fn: (tx: DbTransaction) => Promise<T>): Promise<T> {
    const tx: DbTransaction = {
      query: async <R extends QueryResultRow = QueryResultRow>(
        sql: string,
        params: readonly unknown[] = []
      ): Promise<QueryResult<R>> => {
        this.queries.push({ sql, params });
        return this.handler(sql, params) as QueryResult<R>;
      },
    };

    try {
      const result = await fn(tx);
      this.committedCount += 1;
      return result;
    } catch (error) {
      this.rolledBackCount += 1;
      throw error;
    }
  }

  async checkDatabaseHealth(): Promise<DatabaseHealthReport> {
    return {
      status: "up",
      latencyMs: 1,
      checkedAtUtc: new Date().toISOString(),
    };
  }

  async close(): Promise<void> {}
}
