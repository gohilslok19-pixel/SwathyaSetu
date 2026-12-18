import { ValidationError } from "../errors/databaseErrors";

export interface RedisDriverLike {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  del(key: string): Promise<void>;
  incrWithExpiry(key: string, ttlSeconds: number): Promise<number>;
  ping(): Promise<string>;
}

export interface CacheServiceOptions {
  operationTimeoutMs?: number;
  maxPayloadBytes?: number;
  maxRetries?: number;
  keyPrefix?: string;
}

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  degraded: boolean;
}

export interface CacheHealthReport {
  configured: boolean;
  available: boolean;
  latencyMs: number;
  checkedAtUtc: string;
}

export const CacheKeys = {
  doctorDashboard: (scope: string, date: string) => `dashboard:doctor:${scope}:${date}`,
  supervisorDashboard: (scope: string, date: string) =>
    `dashboard:supervisor:${scope}:${date}`,
  villageSummary: (villageId: string, date: string) => `village:summary:${villageId}:${date}`,
  userPermissions: (userId: string) => `user:permissions:${userId}`,
  coverageAnalytics: (scope: string, period: string) => `analytics:coverage:${scope}:${period}`,
} as const;

export const DefaultCacheTtlSeconds = {
  dashboardSummary: 120,
  villageSummary: 180,
  userPermissions: 300,
  coverageAnalytics: 600,
} as const;

/**
 * Optional Redis cache adapter with strict key conventions, payload limits,
 * operation timeouts, retry bounds, and automatic fallback when Redis is down.
 * Never caches raw patient clinical records by default.
 */
export class RedisCacheService {
  private readonly operationTimeoutMs: number;
  private readonly maxPayloadBytes: number;
  private readonly maxRetries: number;
  private readonly keyPrefix: string;

  constructor(
    private readonly driver: RedisDriverLike | null,
    options: CacheServiceOptions = {}
  ) {
    this.operationTimeoutMs = options.operationTimeoutMs ?? 1500;
    this.maxPayloadBytes = options.maxPayloadBytes ?? 64 * 1024;
    this.maxRetries = options.maxRetries ?? 1;
    this.keyPrefix = options.keyPrefix ?? "swasthsetu:";
  }

  private formatKey(rawKey: string): string {
    const clean = rawKey.trim();
    if (!clean) {
      throw new ValidationError("Cache key cannot be empty.");
    }
    const lower = clean.toLowerCase();
    if (
      lower.includes("patient:") ||
      lower.includes("member:") ||
      lower.includes("visit_note:")
    ) {
      throw new ValidationError(
        "Caching sensitive patient-level records in Redis is prohibited by default."
      );
    }
    return clean.startsWith(this.keyPrefix) ? clean : `${this.keyPrefix}${clean}`;
  }

  private async runWithTimeout<T>(operation: () => Promise<T>): Promise<T> {
    let attempts = 0;
    let lastError: unknown;

    while (attempts <= this.maxRetries) {
      attempts += 1;
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        return await Promise.race([
          operation(),
          new Promise<never>((_, reject) => {
            timer = setTimeout(
              () => reject(new Error("Redis operation timed out")),
              this.operationTimeoutMs
            );
          }),
        ]);
      } catch (err) {
        lastError = err;
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    throw lastError;
  }

  async get<T>(key: string): Promise<T | null> {
    const namespaced = this.formatKey(key);
    if (!this.driver) return null;

    try {
      const raw = await this.runWithTimeout(() => this.driver!.get(namespaced));
      if (!raw) return null;
      return JSON.parse(raw) as T;
    } catch {
      // Fail open to PostgreSQL when Redis is unavailable or corrupted
      return null;
    }
  }

  async setWithTTL<T>(key: string, value: T, ttlSeconds: number): Promise<boolean> {
    const namespaced = this.formatKey(key);
    if (!Number.isInteger(ttlSeconds) || ttlSeconds <= 0) {
      throw new ValidationError("Cache TTL must be a positive integer (seconds).");
    }

    const serialized = JSON.stringify(value);
    if (Buffer.byteLength(serialized, "utf8") > this.maxPayloadBytes) {
      return false;
    }

    if (!this.driver) return false;

    try {
      await this.runWithTimeout(() => this.driver!.set(namespaced, serialized, ttlSeconds));
      return true;
    } catch {
      return false;
    }
  }

  async set<T>(key: string, value: T): Promise<boolean> {
    return this.setWithTTL(key, value, DefaultCacheTtlSeconds.dashboardSummary);
  }

  async delete(key: string): Promise<boolean> {
    const namespaced = this.formatKey(key);
    if (!this.driver) return false;

    try {
      await this.runWithTimeout(() => this.driver!.del(namespaced));
      return true;
    } catch {
      return false;
    }
  }

  async incrementRateLimit(
    key: string,
    windowSeconds: number,
    limit: number
  ): Promise<RateLimitResult> {
    const namespaced = this.formatKey(key);
    if (!this.driver) {
      return { allowed: true, count: 0, degraded: true };
    }

    try {
      const count = await this.runWithTimeout(() =>
        this.driver!.incrWithExpiry(namespaced, windowSeconds)
      );
      return { allowed: count <= limit, count, degraded: false };
    } catch {
      return { allowed: true, count: 0, degraded: true };
    }
  }

  async healthCheck(): Promise<CacheHealthReport> {
    const start = Date.now();
    if (!this.driver) {
      return {
        configured: false,
        available: false,
        latencyMs: 0,
        checkedAtUtc: new Date().toISOString(),
      };
    }

    try {
      const pong = await this.runWithTimeout(() => this.driver!.ping());
      return {
        configured: true,
        available: pong.toUpperCase() === "PONG",
        latencyMs: Date.now() - start,
        checkedAtUtc: new Date().toISOString(),
      };
    } catch {
      return {
        configured: true,
        available: false,
        latencyMs: Date.now() - start,
        checkedAtUtc: new Date().toISOString(),
      };
    }
  }
}
