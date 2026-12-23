# SwasthSetu — API & System Integration Report (Phase 2 / Phase 15)

## 1. API Surface Inventory (`app/backend/src/app.ts` & `website/frontend/src/app/api`)

### A. Next.js BFF Routes (`website/frontend`)
- `POST /api/auth/login`: Authenticates against backend `/api/v1/auth/login`, sets HTTP-only Web session cookie + HTTP-only `swasthsetu_backend_token`, derives role strictly from server response (never client-supplied role).
- `POST /api/auth/logout`: Revokes backend JWT (`jti`) and clears cookies.
- `GET /api/auth/session`: Returns verified session user for authenticated web requests (`401` if absent).
- `GET /api/auth/notifications`: **Fixed during audit.** Fetches live `/api/v1/alerts/priority?pageSize=15`, unwrapping `json.data.items`. Returns clinical reasons to Doctors and strips patient identifiers/reasons for Supervisors (`SUPERVISOR`).
- `ANY /api/portal/[...path]`: Server-side authenticated proxy forwarding Bearer JWT from HTTP-only cookie to `BACKEND_API_URL/api/v1/*`.
- `POST /api/asha/sync`: Web simulator/BFF bridge for ASHA sync submission.

### B. Unified Express Backend API (`/api/v1/*` + Health Probes)
| Prefix | Key Verified Endpoints | Role Enforcement |
| --- | --- | --- |
| `/` | `GET /health`, `GET /ready` | Public probes (no PII; returns PostgreSQL/pool counts and optional Redis state). |
| `/api/v1/auth` | `POST /login`, `POST /logout`, `GET /me` | Verified JWT + token revocation (`HybridTokenRevocationStore`). |
| `/api/v1/portal` | `GET /doctor/overview`, `GET /portal/triage-queue`, `GET /patients/watchlist`, `GET /portal/villages`, `GET /supervisor/overview`, `GET /search`, `GET /audit` | Doctor vs Supervisor isolation; search blocks `PATIENT` entities for Supervisors (`0` leaks verified). |
| `/api/v1/patients` & `/referrals` | `GET /patients/:id`, `GET /referrals`, `GET/POST /referrals/advice` | Doctor-scoped PHC/village access (`withAuthorizedTransaction` + RLS). |
| `/api/v1/supervisor` | `GET /asha-workers`, `GET/POST /doctor-assignments`, `GET/POST/PATCH /response-tasks`, `PUT /escalation-threshold`, `GET/POST /advisories`, `POST /individual-visit-requests`, `GET /villages/:id` | Supervisor operational endpoints; individual doctor visit requests require documented justification (`400` if missing). |
| `/api/v1/alerts` | `GET /priority`, `POST /priority/:alertId/acknowledge` | Reads `priority_alert_outbox`; hides `patientId` and `alertReasons` for Supervisor-only actors. |
| `/api/v1/sync` & `/mobile` | `GET /mobile/bootstrap`, `POST /sync/batches` | ASHA-scoped only (`403` for Supervisor); idempotent client batch/event deduplication + PostgreSQL `SAVEPOINT` partial-success handling. |
| `/api/v1/rules` | `GET /bootstrap`, `POST /evaluate`, `POST /approve`, `POST /activate` | Strict rule governance: blocks `evaluate` in `PRODUCTION_CLINICAL` on `DRAFT` rules (`409`); blocks Supervisor approval (`403`). |
| `/api/v1/analytics` & `/reports` | `POST /analytics/analyze-cluster`, `GET /analytics/outbreak-insights`, `POST /reports/generate` | De-identified aggregate payloads forwarded to Python AI (`:8001`), with deterministic fallback on timeout/outage. |

---

## 2. Integration Findings & Resolution

| Defect ID | Description | Severity | Resolution & Re-Test |
| --- | --- | --- | --- |
| **API-01** | `liveNotifications.ts` expected `json.data` as an array instead of backend envelope `{ items, page, pageSize }`, silently falling back to stale Phase 1 mock fixture text. | **P1** | Updated `liveNotifications.ts` to unwrap `data.items` (returning `[]` rather than stale mocks if empty/unavailable) and scrubbed phrasing for Supervisor strings. Verified live: `DOCTOR` & `SUPERVISOR` received `10` live `priority_alert_outbox` items (`HTTP 200`). |
| **API-02** | Under `1,050`-request burst load, `/portal/triage-queue` and `/mobile/bootstrap` saturated database connections (`305` errors in initial run). | **P1** | Added in-memory single-flight coalescing + short TTL L1 cache (`5s`/`3s`, invalidated on sync/referral mutations) alongside pool tuning (`DB_POOL_MAX=25`). Re-tested: `1050/1050` `HTTP 200` (`0%` error rate). |

---

## 3. Live End-to-End Verification Result (`verify-live-portal-workflows.mjs` + Notifications Check)

Executed after final web edits against running Next.js (`:3000`), Express (`:4000`), Python FastAPI (`:8001`), Supabase PostgreSQL, and Upstash Redis:
- **Live Notifications (`/api/auth/notifications`):** Doctor `200` (`10` live priority alerts), Supervisor `200` (`10` de-identified village alerts, `0` leaked patient IDs).
- **Workflow Checks:** **34/34 PASSED** across Doctor auth, triage, watchlist, patient profile, advice creation, cluster analysis, report generation, Supervisor ops, assignments, tasks, threshold update, advisories, search isolation (`PATIENT leak count = 0`), and cross-role `403` isolation.
