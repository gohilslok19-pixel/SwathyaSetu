import net from "node:net";
import tls from "node:tls";
import { RedisCacheService, type CacheServiceOptions, type RedisDriverLike } from "./redisCacheService";

type RespValue = string | number | null | RespValue[];

function encodeRespCommand(parts: readonly string[]): Buffer {
  const chunks: Buffer[] = [Buffer.from(`*${parts.length}\r\n`, "utf8")];
  for (const part of parts) {
    const buf = Buffer.from(part, "utf8");
    chunks.push(Buffer.from(`$${buf.length}\r\n`, "utf8"));
    chunks.push(buf);
    chunks.push(Buffer.from("\r\n", "utf8"));
  }
  return Buffer.concat(chunks);
}

function tryParseResp(buffer: Buffer, offset = 0): { value: RespValue; nextOffset: number } | null {
  if (offset >= buffer.length) return null;
  const lineEnd = buffer.indexOf("\r\n", offset);
  if (lineEnd === -1) return null;

  const prefix = String.fromCharCode(buffer[offset]!);
  const header = buffer.slice(offset + 1, lineEnd).toString("utf8");

  if (prefix === "+" || prefix === "-") {
    if (prefix === "-") {
      throw new Error(`Redis error: ${header}`);
    }
    return { value: header, nextOffset: lineEnd + 2 };
  }

  if (prefix === ":") {
    return { value: Number.parseInt(header, 10), nextOffset: lineEnd + 2 };
  }

  if (prefix === "$") {
    const byteLen = Number.parseInt(header, 10);
    if (byteLen === -1) {
      return { value: null, nextOffset: lineEnd + 2 };
    }
    const payloadStart = lineEnd + 2;
    const payloadEnd = payloadStart + byteLen;
    if (buffer.length < payloadEnd + 2) return null;
    const text = buffer.slice(payloadStart, payloadEnd).toString("utf8");
    return { value: text, nextOffset: payloadEnd + 2 };
  }

  if (prefix === "*") {
    const count = Number.parseInt(header, 10);
    if (count === -1) {
      return { value: null, nextOffset: lineEnd + 2 };
    }
    const items: RespValue[] = [];
    let cursor = lineEnd + 2;
    for (let i = 0; i < count; i += 1) {
      const parsed = tryParseResp(buffer, cursor);
      if (!parsed) return null;
      items.push(parsed.value);
      cursor = parsed.nextOffset;
    }
    return { value: items, nextOffset: cursor };
  }

  throw new Error(`Unsupported RESP type prefix: ${prefix}`);
}

export interface RespRedisDriverOptions {
  connectTimeoutMs?: number;
  idleTimeoutMs?: number;
}

/**
 * Lightweight, zero-dependency RESP2 Redis client supporting both redis:// (TCP)
 * and rediss:// (TLS, e.g., Upstash Redis). Reuses an authenticated persistent
 * socket across calls to avoid per-request TLS/AUTH handshake overhead. Never logs credentials.
 */
export class RespRedisDriver implements RedisDriverLike {
  private readonly host: string;
  private readonly port: number;
  private readonly useTls: boolean;
  private readonly username: string | null;
  private readonly password: string | null;
  private readonly connectTimeoutMs: number;
  private readonly idleTimeoutMs: number;

  private socket: net.Socket | tls.TLSSocket | null = null;
  private authenticated = false;
  private recvBuffer: Buffer = Buffer.alloc(0);
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private pendingBatch: {
    expectedCount: number;
    results: RespValue[];
    resolve: (values: RespValue[]) => void;
    reject: (err: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  } | null = null;

  constructor(redisUrl: string, options: RespRedisDriverOptions = {}) {
    let parsed: URL;
    try {
      parsed = new URL(redisUrl);
    } catch {
      throw new Error("Invalid REDIS_URL format.");
    }

    if (parsed.protocol !== "redis:" && parsed.protocol !== "rediss:") {
      throw new Error("REDIS_URL must use redis:// or rediss:// protocol.");
    }

    this.host = parsed.hostname;
    this.port = parsed.port ? Number.parseInt(parsed.port, 10) : 6379;
    this.useTls = parsed.protocol === "rediss:";
    this.username = parsed.username ? decodeURIComponent(parsed.username) : null;
    this.password = parsed.password ? decodeURIComponent(parsed.password) : null;
    this.connectTimeoutMs = options.connectTimeoutMs ?? 2000;
    this.idleTimeoutMs = options.idleTimeoutMs ?? 30_000;
  }

  private clearIdleTimer(): void {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }

  private scheduleIdleClose(): void {
    this.clearIdleTimer();
    if (!this.socket || this.idleTimeoutMs <= 0) return;
    this.idleTimer = setTimeout(() => {
      this.resetSocket(new Error("Redis idle socket closed"));
    }, this.idleTimeoutMs);
    this.idleTimer.unref();
  }

  private resetSocket(err?: Error): void {
    this.clearIdleTimer();
    const batch = this.pendingBatch;
    this.pendingBatch = null;
    if (batch) {
      clearTimeout(batch.timer);
      batch.reject(err ?? new Error("Redis connection closed"));
    }
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.destroy();
      this.socket = null;
    }
    this.authenticated = false;
    this.recvBuffer = Buffer.alloc(0);
  }

  private ensureSocket(): Promise<net.Socket | tls.TLSSocket> {
    if (this.socket && !this.socket.destroyed && this.socket.writable) {
      this.socket.ref();
      this.clearIdleTimer();
      return Promise.resolve(this.socket);
    }

    this.resetSocket();

    return new Promise((resolve, reject) => {
      let settled = false;
      const sock = this.useTls
        ? tls.connect({ host: this.host, port: this.port, servername: this.host })
        : net.connect({ host: this.host, port: this.port });

      const timeout = setTimeout(() => {
        if (settled) return;
        settled = true;
        sock.destroy();
        reject(new Error("Redis connect timed out"));
      }, this.connectTimeoutMs);

      const onConnectError = (err: unknown) => {
        clearTimeout(timeout);
        if (!settled) {
          settled = true;
          sock.destroy();
          reject(err instanceof Error ? err : new Error("Redis connection error"));
          return;
        }
        this.resetSocket(err instanceof Error ? err : new Error("Redis socket error"));
      };

      sock.on("error", onConnectError);
      sock.on("close", () => {
        if (!settled) {
          clearTimeout(timeout);
          settled = true;
          reject(new Error("Redis socket closed during connect"));
          return;
        }
        this.resetSocket(new Error("Redis socket closed"));
      });

      sock.on("data", (chunk: Buffer) => {
        const batch = this.pendingBatch;
        if (!batch) return;
        this.recvBuffer = Buffer.concat([this.recvBuffer, chunk]);
        try {
          while (batch.results.length < batch.expectedCount) {
            const parsed = tryParseResp(this.recvBuffer, 0);
            if (!parsed) break;
            batch.results.push(parsed.value);
            this.recvBuffer = this.recvBuffer.slice(parsed.nextOffset);
          }

          if (batch.results.length === batch.expectedCount) {
            clearTimeout(batch.timer);
            this.pendingBatch = null;
            sock.unref();
            this.scheduleIdleClose();
            batch.resolve(batch.results);
          }
        } catch (err) {
          const errorObj = err instanceof Error ? err : new Error("Redis protocol parse error");
          this.resetSocket(errorObj);
        }
      });

      const connectedEvent = this.useTls ? "secureConnect" : "connect";
      sock.once(connectedEvent, () => {
        clearTimeout(timeout);
        if (settled) return;
        settled = true;
        this.socket = sock;
        this.authenticated = !this.password;
        resolve(sock);
      });
    });
  }

  private runPipeline(commands: ReadonlyArray<readonly string[]>): Promise<RespValue[]> {
    const task = this.queue.then(async () => {
      const sock = await this.ensureSocket();
      const allCommands: Array<readonly string[]> = [];
      let authCount = 0;
      if (!this.authenticated && this.password) {
        if (this.username && this.username !== "default") {
          allCommands.push(["AUTH", this.username, this.password]);
        } else {
          allCommands.push(["AUTH", this.password]);
        }
        authCount = 1;
      }
      allCommands.push(...commands);

      const results = await new Promise<RespValue[]>((resolve, reject) => {
        const timer = setTimeout(() => {
          this.resetSocket(new Error("Redis socket timed out"));
        }, this.connectTimeoutMs);

        this.pendingBatch = {
          expectedCount: allCommands.length,
          results: [],
          resolve,
          reject,
          timer,
        };

        const payload = Buffer.concat(allCommands.map((cmd) => encodeRespCommand(cmd)));
        sock.write(payload);
      });

      if (authCount > 0) {
        this.authenticated = true;
      }
      return results.slice(authCount);
    });

    this.queue = task.catch(() => undefined);
    return task;
  }

  async close(): Promise<void> {
    this.resetSocket(new Error("Redis driver closed"));
  }

  async get(key: string): Promise<string | null> {
    const [val] = await this.runPipeline([["GET", key]]);
    return typeof val === "string" ? val : null;
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    await this.runPipeline([["SET", key, value, "EX", String(ttlSeconds)]]);
  }

  async del(key: string): Promise<void> {
    await this.runPipeline([["DEL", key]]);
  }

  async incrWithExpiry(key: string, ttlSeconds: number): Promise<number> {
    const [countVal] = await this.runPipeline([
      ["INCR", key],
      ["EXPIRE", key, String(ttlSeconds)],
    ]);
    return typeof countVal === "number" ? countVal : 1;
  }

  async ping(): Promise<string> {
    const [pong] = await this.runPipeline([["PING"]]);
    return typeof pong === "string" ? pong : "";
  }
}

/**
 * Instantiates RedisCacheService wired to REDIS_URL when configured,
 * or safe no-op fallback when REDIS_URL is blank.
 */
export function createRedisCacheFromEnv(
  env: Record<string, string | undefined> = process.env,
  options: CacheServiceOptions = {}
): RedisCacheService {
  const redisUrl = env.REDIS_URL?.trim();
  if (!redisUrl) {
    return new RedisCacheService(null, options);
  }

  try {
    const driver = new RespRedisDriver(redisUrl, {
      connectTimeoutMs: options.operationTimeoutMs ?? 2000,
    });
    return new RedisCacheService(driver, options);
  } catch {
    return new RedisCacheService(null, options);
  }
}
