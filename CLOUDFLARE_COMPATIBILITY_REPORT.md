# SwasthSetu — Cloudflare Compatibility Report (Phase 9 / Phase 15)

## 1. Compatibility Matrix by Component

| Component | Target Host | Cloudflare Workers Compatible? | Observed Technical Details |
| --- | --- | --- | --- |
| **`website/frontend` (Next.js 15.5)** | Cloudflare Workers (`@opennextjs/cloudflare`) | **YES (Adapter Required)** | Inspected `src/**`: uses pure Web APIs (`crypto.subtle`, `btoa`/`atob`, `TextEncoder`, `fetch`, `cookies()`). Zero `node:fs`/`child_process` runtime imports in routes/middleware (`middleware.ts` runs at `34.6 kB`). Local Geist fonts eliminate Google Font build network dependency. Only `next.config.ts` touches `node:path` at build time. |
| **`app/backend` & `website/backend` (Express 4)** | Node.js Container / Cloud Run / Fly / Railway (recommended initially) | **NO (Without Refactoring)** | Relies on `express` (`app.listen`), `node:fs` (`loadEnvFile.ts`, `rules.service.ts` reading JSON files), `node:net`/`node:tls` (`RespRedisDriver` TCP sockets), and module-global `pg.Pool` (`PgPoolManager`). Rewriting to Cloudflare Workers requires porting routes to Hono/itty-router, bundling JSON rule assets statically, switching to REST Upstash client, and wiring per-request Hyperdrive `pg` clients. |
| **`website/ai-analyzer` (FastAPI Python)** | Python ASGI Container (recommended) | **NO (Do Not Force)** | Uses `fastapi==0.115.14`, `pydantic==2.13.5` (compiled `pydantic-core`), `uvicorn==0.30.6`, and `httpx==0.27.2`. Native ASGI container hosting preserves all privacy tests and retry logic without breaking compatibility on Python Workers. |
| **`database/` (Supabase PostgreSQL + Redis)** | Supabase + Upstash Redis + Optional Hyperdrive | **Supported Upstream** | Supabase PostgreSQL remains the central authoritative database; Cloudflare Hyperdrive can accelerate connection pooling from OpenNext SSR/Workers when deployed. |
| **`app/frontend` (Android Kotlin APK)** | Android Devices via HTTPS | **Client Consumer** | Connects over HTTPS to public API domain once release DNS + TLS are live (`usesCleartextTraffic="false"` already enforced in release `AndroidManifest.xml`). |

---

## 2. Prepared Configuration & Observed Deployment Blocker

- **Created Template:** `website/frontend/wrangler.example.jsonc` prepared with `compatibility_flags: ["nodejs_compat", "global_fetch_strictly_public"]`, `.open-next/worker.js`, `ASSETS` binding, `staging` / `production` env separation (`ENABLE_DEV_DEMO_AUTH="false"`), and Hyperdrive binding placeholders (`HYPERDRIVE`).
- **Environment Templates:** Created `app/backend/.env.staging.example` and `website/frontend/.env.staging.example`.
- **External Host Blockers Observed:**
  1. `wrangler` CLI is not installed (`Get-Command wrangler` absent) and no Cloudflare account credentials exist on this machine.
  2. `@opennextjs/cloudflare` is not yet installed in `website/frontend/package.json` because Cloudflare deployment requires an authenticated Cloudflare target and staging domain first.

---

## 3. Recommended Safe Hybrid Cloudflare Rollout

1. **Web Portal (`website/frontend`):** Deploy onto **Cloudflare Workers** via `@opennextjs/cloudflare` + `wrangler.jsonc`, fronting `api-staging` / `api` origins over HTTPS.
2. **Backend API (`app/backend`):** Deploy on a **Node.js container host** (behind Cloudflare DNS/TLS proxy & WAF) rather than forcing Express/TCP sockets/fs modules into Workers prematurely. Keep Supabase PostgreSQL + Upstash Redis connected over TLS.
3. **Real-Time Live Push Upgrade (Future Phase):** When adding WebSockets beyond the verified 10-second live polling fallback on `/api/auth/notifications`, add a lightweight **Cloudflare Durable Object** notification fan-out room triggered by a server-signed webhook after PostgreSQL `priority_alert_outbox` persistence, keeping PostgreSQL as the single source of truth.
4. **AI Service (`website/ai-analyzer`):** Keep on an **internal Python ASGI container** accessible only by `app/backend` using `AI_SERVICE_TOKEN`.
