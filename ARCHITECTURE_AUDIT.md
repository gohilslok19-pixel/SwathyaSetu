# SwasthSetu — Architecture Audit (Phase 1 / Phase 15)

## 1. Repository Module Map (Observed Layout)

| Path | Role | Technology Stack | Runtime Independence |
| --- | --- | --- | --- |
| `app/frontend` | Native ASHA Offline Field App | Kotlin, Java 17, Jetpack Compose, Material 3, MVVM, SQLite, Coroutines, Serialization | Standalone Android APK; offline-first via local SQLite; syncs over HTTPS to `app/backend` (`/api/v1/*`). |
| `app/backend` | **Unified Shared Backend (API v1)** | Node.js, TypeScript, Express 4.21, Helmet, CORS, Scrypt/HS256 Auth | **Single authoritative API server** used by BOTH Android ASHA app and Web Portal BFF. |
| `website/backend` | Web Backend Entry Wrapper | Node.js shim (`require("../../app/backend/dist/src/server.js")`) | Eliminates duplicate backend code; boots the exact `@swasthsetu/backend` container. |
| `app/rule-engine` | Deterministic Screening Rule Engine | TypeScript + canonical JSON rule bundle + Android SHA-256 parity check | Embedded as `@swasthsetu/rule-engine` in `app/backend` and bundled into `app/frontend` assets. |
| `website/frontend` | Doctor & Supervisor Web Dashboards + BFF | Next.js 15.5 (`App Router`), React 19, Tailwind CSS v4, Edge Middleware | Serves UI pages (`33` routes), handles HTTP-only cookies, proxies `/api/portal/*` and `/api/auth/notifications` to `app/backend`. |
| `website/ai-analyzer` | De-identified Outbreak & Report Service | Python, FastAPI 0.115.14, Pydantic 2.13.5, Uvicorn 0.30.6, httpx 0.27.2 | Separate HTTP microservice called strictly server-side by `app/backend` (`AnalyticsBridgeService`). Fail-open fallback built into Express backend. |
| `database/` | Authoritative PostgreSQL Schema & Tooling | Supabase PostgreSQL (67 tables, 18 SQL migrations), `@swasthsetu/data-layer` (`pg` + Upstash RESP Redis driver) | Central source of truth for all clinical, operational, sync, outbox, and audit records. |
| `temp-asha-phone-web` | Demo Phone Simulator (Non-Production) | Vite/esbuild Web Simulator | Temporary 16.5:9 demonstration simulator only; excluded from production deployment. |
| `apps/*` & `archive/*` | Legacy / Archived Folders | Old workspace experiments / build caches | Inactive historical artifacts; keep excluded from production deploy pipelines. |

---

## 2. Service Communication Topology

```text
[Android ASHA App] ──(Local SQLite + Embedded Rule Engine SHA-256)──┐
                                                                      ▼ HTTPS (Bearer JWT)
[Doctor / Supervisor Browser] ──(HTTPS + HTTP-Only Session)──► [website/frontend (Next.js BFF)]
                                                                      │ Internal API Call (Bearer JWT)
                                                                      ▼
                                                           [app/backend (Express API v1)]
                                                             ├──► [database/data-layer] ──► [Supabase PostgreSQL (swasthsetu_app + RLS)]
                                                             ├──► [RedisCacheService] ──► [Upstash Redis (Optional Cache/RateLimit/Revocation)]
                                                             └──► [AnalyticsBridgeService] ──► [website/ai-analyzer (FastAPI)] ──► [Gemini API (Aggregate-Only)]
```

---

## 3. Architectural Verification Answers

1. **Do Android and Web use the same backend & database?**
   - **Yes.** `website/backend/server.js` runs `app/backend/dist/src/server.js`. Both surfaces talk to the same `/api/v1/*` Express modular monolith, `@swasthsetu/data-layer` repositories, and 67-table Supabase PostgreSQL database.
2. **Does duplicate backend functionality exist?**
   - **No active runtime duplication.** Active routing lives exclusively in `app/backend/src/`. Legacy folders under `apps/` and `archive/` are inactive.
3. **Is AI decoupled from critical alerts?**
   - **Yes.** RED and ORANGE screening evaluations write directly inside PostgreSQL transactions to `priority_alert_outbox` (`bypassed_ai_pipeline = true`) without calling `website/ai-analyzer` or Gemini.
4. **Can core operations survive Redis or AI outage?**
   - **Yes.** Tested live in `verify-outage-and-sync-recovery.mjs`: Redis failures fall back cleanly to memory/PostgreSQL (`GET /ready` `200`, `cache: "down"`), and AI downtime triggers deterministic statistical fallback summaries (`200`).
5. **What CI/CD workflows exist?**
   - **None currently.** No `.github/` workflows were found in the repository (`Get-ChildItem -Force -Path . -Filter .github`).
