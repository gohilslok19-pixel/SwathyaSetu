import type { AddressInfo } from "node:net";
import type {
  ActorContext,
  DatabaseHealthReport,
  DbTransaction,
  DbTransactionManager,
  QueryResult,
  QueryResultRow,
} from "@swasthsetu/data-layer";
import { createApp } from "../src/app";
import { loadBackendConfig } from "../src/config/env";
import { createBackendContainer } from "../src/container";
import { DevDemoCredentialVerifier } from "../src/modules/auth/auth.service";

export interface RecordedSqlCall {
  sql: string;
  params: readonly unknown[];
}

export type MockQueryHandler = (
  sql: string,
  params: readonly unknown[]
) => QueryResult<QueryResultRow>;

export class InMemoryDbManager implements DbTransactionManager {
  readonly queries: RecordedSqlCall[] = [];

  constructor(private readonly handler: MockQueryHandler) {}

  async withAuthorizedTransaction<T>(
    actor: ActorContext,
    fn: (tx: DbTransaction) => Promise<T>
  ): Promise<T> {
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
    return fn(tx);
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
    return fn(tx);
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

export async function startTestBackend(handler: MockQueryHandler = () => ({ rowCount: 0, rows: [] })) {
  const db = new InMemoryDbManager(handler);
  const config = loadBackendConfig({
    APP_ENV: "test",
    JWT_SECRET: "test-only-backend-secret-with-more-than-32-chars",
    ENABLE_DEV_DEMO_AUTH: "true",
    CORS_ORIGINS: "http://localhost:3000",
  });

  const container = createBackendContainer({
    config,
    db,
    credentialVerifier: new DevDemoCredentialVerifier(),
  });
  const app = createApp(container);

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const srv = app.listen(0, "127.0.0.1", () => resolve(srv));
  });

  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  return {
    baseUrl,
    db,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}
