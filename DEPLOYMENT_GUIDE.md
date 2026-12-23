# SwasthSetu — Staging & Production Deployment Guide (Phase 13–15)

> **Important:** Do NOT run staging or production deployments with `ENABLE_DEV_DEMO_AUTH=true` or synthetic seed data (`001_synthetic_dev_seed.sql`) on a real-patient database.

---

## 1. Environment Separation

| Environment | Database | Backend (`app/backend`) | Web (`website/frontend`) | AI (`website/ai-analyzer`) |
| --- | --- | --- | --- | --- |
| **Development** | Local / Dev Supabase + Redis (`database/.env`) | `http://127.0.0.1:4000` | `http://127.0.0.1:3000` | `http://127.0.0.1:8001` |
| **Staging** | Dedicated Staging Supabase + Upstash (`synthetic` only) | `app/backend/.env.staging` (`Node Container`) | Cloudflare Workers via `wrangler.example.jsonc` (`env.staging`) | Internal Python ASGI Container |
| **Production** | Isolated Production Supabase + PITR Backups + CA TLS | Dedicated Production Node Cluster + Cloudflare Proxy | Cloudflare Workers (`env.production`) | Isolated Internal Python ASGI Container |

Prepared starter templates in repo:
- `website/frontend/wrangler.example.jsonc`
- `app/backend/.env.staging.example`
- `website/frontend/.env.staging.example`

---

## 2. Step-by-Step Staging Deployment

### Step 1: Database Provisioning & Migrations
1. Create a fresh staging Supabase project and configure `DATABASE_DIRECT_URL` (`:5432`) and `DATABASE_URL` (`:6543` pooler, `swasthsetu_app` role).
2. Enable SSL strict verification (`DB_SSL=true`, `DB_SSL_REJECT_UNAUTHORIZED=true`, `DB_SSL_CA_PATH`).
3. Apply sequential migrations `0001` through `0018` from `database/migrations/` and run `node database/scripts/validate-migrations.mjs`.
4. Provision staging synthetic users only in staging (never in production).

### Step 2: Python AI Analyzer (`website/ai-analyzer`)
1. Deploy `website/ai-analyzer` to an internal ASGI container service (e.g., Cloud Run / Fly / Railway private network) with `uvicorn app.main:app --host 0.0.0.0 --port 8001`.
2. Store `GEMINI_API_KEY` and `AI_SERVICE_TOKEN` in container secrets only. Do not expose `:8001` publicly without authentication.

### Step 3: Unified Express Backend (`app/backend`)
1. Copy `app/backend/.env.staging.example` -> `.env.staging` and populate real secrets (`openssl rand -hex 32` for `JWT_SECRET`). Verify `ENABLE_DEV_DEMO_AUTH=false`.
2. Build shared dependencies cleanly:
   - `npm --prefix database/data-layer run build`
   - `npm --prefix app/rule-engine run build`
   - `npm --prefix app/backend run build`
3. Start `node app/backend/dist/src/server.js` behind HTTPS (Cloudflare proxied domain e.g. `https://api-staging...`).
4. Verify `/health` returns `200` and `/ready` reports `ready: true`.

### Step 4: Web Portal (`website/frontend`) on Cloudflare Workers
1. Install `@opennextjs/cloudflare` and authenticate `wrangler login`.
2. Copy `website/frontend/wrangler.example.jsonc` -> `website/frontend/wrangler.jsonc`, substituting real Hyperdrive IDs and domain names (`BACKEND_API_URL`, `NEXT_PUBLIC_APP_URL`).
3. Upload runtime secrets via `wrangler secret put SESSION_SECRET --env staging` (and `AI_SERVICE_TOKEN` if applicable).
4. Build and deploy OpenNext Worker: `npx opennextjs-cloudflare build && npx wrangler deploy --env staging`.

### Step 5: Android Staging APK (`app/frontend`)
1. Configure staging HTTPS base URL in Gradle `BuildConfig` (do not use `http://` in release builds; `main/AndroidManifest.xml` blocks cleartext traffic).
2. Assemble and test `SwasthSetu-ASHA` APK against the staging HTTPS endpoint on physical Android hardware.

---

## 3. Production Go-Live Checklist (Human Sign-Off Required)

- [ ] Qualified Medical Officer has signed off `app/rule-engine` rules (moved from `DRAFT` / `REFERENCE_ONLY` to `APPROVED` -> `ACTIVE`).
- [ ] Offline SQLite encryption (SQLCipher + Android Keystore) implemented and verified on device.
- [ ] Isolated `pg_dump` + `psql` restore drill succeeded and PITR backup verified on Production Supabase.
- [ ] Separate production `JWT_SECRET`, `SESSION_SECRET`, `DATABASE_URL` (`DB_SSL_REJECT_UNAUTHORIZED=true`), and `CORS_ORIGINS` set.
- [ ] Automated CI workflows added and green.
- [ ] User/Project Lead explicitly approves public launch.
