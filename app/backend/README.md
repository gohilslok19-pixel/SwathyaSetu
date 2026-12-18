# SwasthSetu — Backend API (`apps/backend`)

Modular monolith backend built with **Node.js + Express + TypeScript**, wired directly to `@swasthsetu/data-layer` (`database/data-layer`) to serve **both**:
- **Web Dashboard** (PHC Doctor & Block/ANM Supervisor via HTTP-only cookies)
- **Android Mobile App** (ASHA field workers via Bearer JWT + offline batch sync)

> **Current Scope Boundary:**
> - Frontend (`apps/web/`) is intentionally **not connected** yet so you can test `apps/backend/` independently first.
> - **Risk Rule Engine** (on-device/server thresholds) and **AI Analyzer / Report Generation** (FastAPI + Gemini privacy gate) are intentionally **not included** here and will be built next.

---

## Architecture & Security

- **Authentication (`POST /api/v1/auth/login`):** Single common login endpoint. Role, PHC, and village scope come strictly from the verified account—never from client request bodies.
  - `surface: "WEB"` sets an HTTP-only `swasthsetu_access_token` cookie (never exposes token in JSON).
  - `surface: "ANDROID"` returns a Bearer `accessToken` for secure Android storage.
  - `POST /api/v1/auth/logout` immediately revokes the token `jti` (`HybridTokenRevocationStore`).
- **Authorization:** Express `requireRoles(...)` + service PHC/village guards + PostgreSQL Row Level Security (`SET LOCAL ROLE swasthsetu_app` and `app.current_user_id`).
- **Supervisor Privacy Default:** Supervisors are blocked (`403`) from raw patient lists and clinical visit history endpoints, accessing aggregate coverage and operational assignments instead.
- **Safety:** `helmet()`, CORS allowlist, `256kb` JSON payload limit, rate limiter (Redis with in-memory fallback), correlation IDs, structured logs without PII/tokens, and sanitized `ApiErrorEnvelope` responses.

---

## API Endpoints (`/api/v1`)

| Module | Method & Path | Allowed Roles | Purpose |
| --- | --- | --- | --- |
| **Health** | `GET /health`, `GET /ready` | Public | Liveness & DB/cache readiness (no secrets/PII) |
| **Auth** | `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me` | Public (`login`) / Authenticated | Web cookie & Mobile Bearer login, revocation, actor scope |
| **Org** | `GET /api/v1/org/phcs`, `GET /api/v1/org/villages` | Authenticated (RLS scoped) | Active PHCs & villages within user's scope |
| **Patients** | `POST /households`, `POST /members`, `GET /villages/:villageId/members`, `GET /members/:memberId`, `POST /members/:memberId/consents` | `ASHA_WORKER`, `DOCTOR`, `SYSTEM_ADMIN` | Household/member registration, clinical profile (audited), consents |
| **Visits** | `POST /api/v1/visits`, `GET /api/v1/visits/patient/:patientId` | `ASHA_WORKER` (`POST`), `DOCTOR`/`ASHA_WORKER` (`GET`) | Append-only visits, typed vitals, symptoms & risk ref |
| **Referrals** | `GET /triage-queue`, `PATCH /:referralId/status`, `POST /:referralId/notes`, `POST /advice`, `POST /follow-ups` | `DOCTOR`, `ASHA_WORKER` (follow-ups) | Triage queue, state transitions, notes, ASHA advice |
| **Supervisor** | `GET /coverage`, `POST /doctor-assignments`, `POST /doctor-camps`, `POST /individual-visit-requests`, `POST /response-tasks`, `PATCH /response-tasks/:taskId/status`, `POST /advisories` | `SUPERVISOR` (+ `DOCTOR` on coverage/exceptional visit) | Coverage snapshots, camp/village assignments, tasks, advisories |
| **Sync** | `POST /api/v1/sync/batches`, `GET /api/v1/sync/batches` | `ASHA_WORKER`, `SUPERVISOR` (`GET`) | Idempotent bounded (`1..50`) offline batch sync with partial acks |
| **Mobile** | `GET /api/v1/mobile/bootstrap`, `PATCH /api/v1/mobile/advice/:adviceId/read` | `ASHA_WORKER` | Pull villages, advice inbox, advisories & follow-ups |

---

## Local Setup & Testing (Windows Command Prompt `cmd.exe`)

```cmd
copy apps\backend\.env.example apps\backend\.env
npm --prefix database\data-layer install && npm --prefix database\data-layer run build
npm --prefix apps\backend install
npm --prefix apps\backend run typecheck
npm --prefix apps\backend run build
npm --prefix apps\backend test
```

To run the server locally against a PostgreSQL database (after applying `database/migrations/0001`–`0012`):

```cmd
npm --prefix apps\backend start
```
