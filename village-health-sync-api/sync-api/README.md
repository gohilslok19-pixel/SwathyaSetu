# Village Health System - Sync API

Offline-first backend for ASHA / ANM workers, PHC doctors and supervisors.

Node.js + Express + TypeScript. Runs with an in-memory demo database out of the box,
and switches to Supabase with one environment variable.

---

## 5-minute plug-in guide (for teammates)

### Step 1 - Install and run with demo data (no database needed)

```bash
cd sync-api
cp .env.example .env
npm install
npm run dev
```

The API starts on `http://localhost:3000` with `USE_MOCK_DB=true`.
Open `http://localhost:3000/docs` for Swagger UI.

### Step 2 - Call it

```bash
# public health check
curl http://localhost:3000/health

# who am I
curl -H "Authorization: Bearer demo-asha" http://localhost:3000/auth/me

# dashboard
curl -H "Authorization: Bearer demo-doctor" http://localhost:3000/dashboard/overview
```

Demo tokens (mock mode only):

| Token | Role | Scope |
|---|---|---|
| `demo-asha` | asha | `village-rampur` |
| `demo-anm` | anm | `village-sonapur` |
| `demo-doctor` | doctor | `phc-rampur` |
| `demo-supervisor` | supervisor | `phc-rampur` |
| `demo-inactive` | asha (deactivated) | always `403 FORBIDDEN` |
| `token:<role>` | any role | synthetic user, dev only |

### Step 3 - Connect Supabase

1. Create a Supabase project.
2. Apply the schema from `../shared/db-contract.md` (9 tables, 4 views, 6 RPCs).
3. Create the auth users, then insert matching rows in `public.users`
   (`id` = the auth user id, plus `role`, `is_active`, `village_id`, `phc_id`).
4. Set these in `.env`:

```env
NODE_ENV=production
USE_MOCK_DB=false
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
AI_API_URL=https://your-ai-service
AI_INTERNAL_KEY=...
WEB_ORIGIN=https://your-web-app
MOBILE_ORIGIN=https://your-mobile-app
```

5. `npm run build && npm start`

Demo tokens stop working as soon as `USE_MOCK_DB=false` or `NODE_ENV=production`.

### Step 4 - Connect the frontend

Point the app at the API base URL and send the Supabase access token:

```
Authorization: Bearer <supabase access token>
```

Types and Zod schemas live in `../shared/api-contracts.ts` (mirrored to `src/shared/`).
Import them in `mobile/` and `web/` so the payloads always match.

### Step 5 - Connect the Python AI service

The gateway calls:

| Method | Path | Body |
|---|---|---|
| `POST` | `${AI_API_URL}/analyze` | `{ village_id, patient_id?, symptoms?, vitals?, language }` |
| `GET` | `${AI_API_URL}/village-status/:id` | - |
| `GET` | `${AI_API_URL}/report/:villageId?language=en` | - |

Every call sends `X-Internal-Key: ${AI_INTERNAL_KEY}` and times out after 10 seconds.
If the service is offline or slow, the API returns the stored `ai_reports` row instead
(`source: "fallback"`). Successful responses are cached for 5 minutes and saved to `ai_reports`.

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start with hot reload (`tsx watch`) |
| `npm run build` | Compile TypeScript to `dist/` and copy docs |
| `npm start` | Run the compiled server |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Run the Vitest suites |

---

## API surface

| Method | Path | Roles | Notes |
|---|---|---|---|
| `GET` | `/health` | public | status, mode, timestamp |
| `GET` | `/auth/me` | any authenticated | profile |
| `POST` | `/sync/push` | all | max 200 records, LWW, server risk, auto-alerts |
| `GET` | `/sync/pull` | all | cursor pagination, tenant scoped |
| `GET` | `/dashboard/overview` | all | KPIs, risk counts, outbreak flags |
| `GET` | `/dashboard/villages` | all | scoped list |
| `GET` | `/dashboard/villages/:id` | all | scoped detail |
| `GET` | `/dashboard/patients` | all | filters + pagination |
| `GET` | `/dashboard/patients/:id` | all | patient + recent visits |
| `PATCH` | `/dashboard/patients/:id/referral-status` | doctor, supervisor | |
| `POST` | `/dashboard/patients/:id/notes` | doctor, supervisor | |
| `GET` | `/dashboard/alerts` | all | filters |
| `PATCH` | `/dashboard/alerts/:id` | doctor, supervisor | acknowledge / resolve |
| `GET` | `/dashboard/workers` | **supervisor only** | others get `403 FORBIDDEN` |
| `POST` | `/ai/analyze` | all | AI proxy + fallback |
| `GET` | `/ai/village-status/:id` | all | AI proxy + fallback |
| `GET` | `/ai/report/:villageId` | all | AI proxy + fallback |

---

## Sync protocol

### Push

```jsonc
{
  "device_id": "device-001",
  "records": {
    "families": [ /* ... */ ],
    "patients": [ /* ... */ ],
    "visits":   [ /* ... */ ]
  }
}
```

Rules:

1. **Max 200 records** per batch (families + patients + visits). More -> `413 BATCH_TOO_LARGE`.
2. **Insert order** is always `families -> patients -> visits`. A patient whose family is
   missing fails with `MISSING_PARENT`; it does not abort the batch.
3. **Last-Write-Wins** on `client_updated_at`:
   - newer -> applied
   - equal -> idempotent replay, accepted as a no-op
   - older -> `STALE_WRITE`
4. **Visits are append-only.** An existing visit id is never mutated.
5. **Risk is server-owned.** `riskEngine.ts` evaluates `shared/risk-rules.json` and
   overwrites any `risk_level` sent by the client.
6. **Alerts** are created automatically for `HIGH` and `CRITICAL` visits
   (one open alert per patient + rule set).
7. The response is always partial-success:

```jsonc
{
  "accepted_ids": ["..."],
  "failed": [{ "id": "...", "entity": "visit", "code": "STALE_WRITE", "message": "..." }],
  "server_time": "2026-01-31T10:00:00.000Z",
  "applied": { "families": 1, "patients": 1, "visits": 1 },
  "alerts_created": 1
}
```

### Pull

```
GET /sync/pull?since=<ISO timestamp>&limit=200
```

Returns `{ server_time, since, next_since, has_more, families, patients, visits, alerts }`,
scoped to the caller's village (asha/anm) or PHC (doctor/supervisor).
Store `next_since` and send it as `since` on the next call.

---

## Triage rules

`shared/risk-rules.json` holds 10 deterministic rules:

| Rule | Severity | Trigger |
|---|---|---|
| `R001` | CRITICAL | SpO2 < 90 |
| `R002` | CRITICAL | systolic >= 180 or diastolic >= 120 |
| `R003` | CRITICAL | temperature >= 40 C |
| `R004` | CRITICAL | breathing difficulty / severe chest pain / RR >= 30 |
| `R005` | HIGH | diarrhoea + any dehydration sign |
| `R006` | HIGH | temperature >= 38.5 C |
| `R007` | HIGH | systolic >= 160 or diastolic >= 100 |
| `R008` | HIGH | pulse >= 120 or <= 50 |
| `R009` | MEDIUM | SpO2 < 94 |
| `R010` | MEDIUM | systolic >= 140 or diastolic >= 90 |

The overall level is the highest severity of the matched rules.

---

## Security baseline

| Control | Where |
|---|---|
| Strict env validation, crash on bad config | `src/config/env.ts` |
| `USE_MOCK_DB` parsed strictly (`"false"` -> `false`) | `src/config/env.ts` |
| Mock tokens disabled in production / real DB | `src/middleware/auth.ts` |
| Deactivated user -> `403 FORBIDDEN` | `src/middleware/auth.ts` |
| Role guard (`/workers` = supervisor only) | `src/middleware/rbac.ts` |
| Village / PHC isolation (anti-IDOR) | `src/middleware/rbac.ts` + repositories |
| Strict Zod schemas, vitals bounds | `src/shared/api-contracts.ts` |
| Recursive XSS sanitizer | `src/middleware/sanitize.ts` |
| `helmet`, CORS allowlist, HTTPS enforcement | `src/app.ts` |
| Rate limit 30/min sync, 100/min dashboard + AI, keyed by user id + IP | `src/middleware/rateLimit.ts` |
| `express.json({ limit: '1mb' })` | `src/app.ts` |
| `/docs` off in production, stack traces hidden | `src/app.ts`, `src/middleware/errorHandler.ts` |
| SSRF guard on `AI_API_URL` | `src/config/logger.ts` |
| Pino redaction of secrets + security audit events | `src/config/logger.ts` |

---

## Project layout

```
sync-api/
  src/
    app.ts                 Express app factory
    server.ts              HTTP server + graceful shutdown
    config/                env, logger, supabase clients
    middleware/            auth, rbac, sanitize, rateLimit, validate, errorHandler
    repositories/          interface + in-memory + supabase
    services/              riskEngine, syncService, aiService
    controllers/           health, auth, sync, dashboard, ai
    routes/                route tables
    shared/                mirror of /shared (api-contracts.ts, risk-rules.json)
    docs/                  openapi.yaml, postman_collection.json
  tests/                   vitest suites
  scripts/copy-assets.js
```

---

## Tests

```bash
npm test
```

| Suite | Covers |
|---|---|
| `tests/middleware.test.ts` | env parsing, mock/JWT auth, inactive user, rate limiting |
| `tests/sync.test.ts` | batch cap, relational order, LWW, risk override, auto-alerts, partial failure, cursor pull |
| `tests/dashboard.test.ts` | KPIs, referrals, notes, alert resolution, supervisor-only workers |
| `tests/security.audit.test.ts` | cross-village / cross-PHC IDOR, prod token bypass, XSS, SSRF, hidden stack traces, AI fallback |

---

## Deploy

`render.yaml` at the repository root deploys this service.
Set the secret environment variables in the Render dashboard - never commit them.
