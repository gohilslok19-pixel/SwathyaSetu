import assert from "node:assert/strict";
import net from "node:net";
import test from "node:test";
import { createRedisCacheFromEnv, RespRedisDriver } from "../src/cache/respRedisDriver";
import { RedisCacheService } from "../src/cache/redisCacheService";

test("RespRedisDriver speaks RESP2 protocol over TCP socket and integrates with RedisCacheService", async () => {
  const store = new Map<string, string>();
  const counters = new Map<string, number>();

  const server = net.createServer((socket) => {
    socket.on("data", (chunk) => {
      const text = chunk.toString("utf8");
      const lines = text.split("\r\n");
      const replies: string[] = [];

      let i = 0;
      while (i < lines.length) {
        const line = lines[i];
        if (!line || !line.startsWith("*")) {
          i += 1;
          continue;
        }
        const argc = Number.parseInt(line.slice(1), 10);
        const args: string[] = [];
        let cursor = i + 1;
        for (let k = 0; k < argc && cursor + 1 < lines.length; k += 1) {
          args.push(lines[cursor + 1] ?? "");
          cursor += 2;
        }
        i = cursor;

        const cmd = (args[0] ?? "").toUpperCase();
        if (cmd === "AUTH" || cmd === "SET") {
          if (cmd === "SET" && args[1] && args[2] !== undefined) {
            store.set(args[1], args[2]);
          }
          replies.push("+OK\r\n");
        } else if (cmd === "PING") {
          replies.push("+PONG\r\n");
        } else if (cmd === "GET") {
          const val = args[1] ? store.get(args[1]) : undefined;
          replies.push(
            val !== undefined ? `$${Buffer.byteLength(val)}\r\n${val}\r\n` : "$-1\r\n"
          );
        } else if (cmd === "DEL") {
          if (args[1]) store.delete(args[1]);
          replies.push(":1\r\n");
        } else if (cmd === "INCR") {
          const next = (counters.get(args[1]!) ?? 0) + 1;
          counters.set(args[1]!, next);
          replies.push(`:${next}\r\n`);
        } else if (cmd === "EXPIRE") {
          replies.push(":1\r\n");
        } else {
          replies.push("-ERR unknown\r\n");
        }
      }

      if (replies.length > 0) {
        socket.write(replies.join(""));
      }
    });
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as net.AddressInfo;

  const driver = new RespRedisDriver(`redis://:secret@127.0.0.1:${address.port}`);
  try {
    const cache = new RedisCacheService(driver);

    const health = await cache.healthCheck();
    assert.equal(health.configured, true);
    assert.equal(health.available, true);

    const ok = await cache.setWithTTL("dashboard:doctor:phc1:2026-12-17", { count: 4 }, 60);
    assert.equal(ok, true);

    const cached = await cache.get<{ count: number }>("dashboard:doctor:phc1:2026-12-17");
    assert.deepEqual(cached, { count: 4 });

    const rl = await cache.incrementRateLimit("ratelimit:test", 60, 5);
    assert.equal(rl.degraded, false);
    assert.equal(rl.count, 1);

    await cache.delete("dashboard:doctor:phc1:2026-12-17");
    assert.equal(await cache.get("dashboard:doctor:phc1:2026-12-17"), null);

    // Invalid / blank REDIS_URL safely degrades
    const noopCache = createRedisCacheFromEnv({});
    assert.equal((await noopCache.healthCheck()).configured, false);
  } finally {
    await driver.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
