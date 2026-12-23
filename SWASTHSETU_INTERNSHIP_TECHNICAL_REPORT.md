# SwasthSetu — Internship Technical Project Report

> **Clinical Scope & Safety Notice:** **SwasthSetu** is an offline-first community healthcare **screening, early-risk identification, and care-coordination platform** — **not** an automated diagnostic or prescribing system. All deterministic screening rules (`ref-v1.0.0-draft`) remain intentionally gated in `DRAFT` / `REFERENCE_ONLY` status pending qualified Medical Officer review before live patient deployment.

| Project Attribute | Details |
| :--- | :--- |
| **Project Title** | **SwasthSetu** — Rural Healthcare Screening, Early-Risk Triage & Care-Coordination Platform |
| **Project Type** | Internship Capstone Engineering Project |
| **Team & Contributors** | • **Slok Gohil** — *AI Engineer & Project Coordinator*<br>• **Atharav Ghugare** — *Frontend Engineer (Web & Mobile UI)*<br>• **Atharv Tambe** — *Backend Engineer (API, Database & Sync)* |
| **Repository** | `https://github.com/gohilslok19-pixel/SwathyaSetu` (branch `main`, latest pushed commit `af565bb`) |
| **Report Date** | December 2026 |

---

## 1. Executive Summary & Problem Statement

Rural public health delivery depends heavily on Accredited Social Health Activists (**ASHA / ANM workers**) conducting doorstep screenings across villages where mobile internet connectivity is intermittent or unavailable. Paper-based registers delay the escalation of high-risk maternal, newborn, child, and chronic conditions to Primary Health Centre (**PHC**) Medical Officers, while health administrators (**Block Supervisors**) lack timely block-level coverage visibility.

**SwasthSetu** addresses this coordination gap through three integrated surfaces unified by a secure modular monolith backend, a strict relational database, and a privacy-preserving AI analytics service:

1. **ASHA / ANM Android Mobile App (`app/frontend`):** Offline-first Kotlin / Jetpack Compose app backed by local **SQLite** and an on-device **Age-Aware, Activity-Aware Deterministic Rule Engine**, allowing uninterrupted field screenings, instant risk alerts (`GREEN`, `AMBER`, `ORANGE`, `RED`), and idempotent queue synchronization when connectivity returns.
2. **PHC Doctor Web Portal (`website/frontend/src/app/doctor`):** Role-isolated clinical dashboard featuring a severity-first triage queue, original vs. repeat vitals visualization, referral status workflow (`NEW → REVIEWED → REFERRED → TREATED`), ASHA advice delivery, Maternal & Child watchlists, and village symptom cluster verification.
3. **Block Supervisor Web Portal (`website/frontend/src/app/supervisor`):** Strictly de-identified operational dashboard providing village screening coverage, ASHA sync health monitoring, doctor village/camp scheduling, response task tracking, and block-level advisories—with zero individual patient clinical record leakage.

---

## 2. Team Contributors & Responsibilities

| Contributor | Role | Primary Engineering Scope |
| :--- | :--- | :--- |
| **Slok Gohil** | **AI Engineer & Coordinator** | • Designed and coordinated end-to-end architecture across `app/`, `website/`, and `database/` stacks.<br>• Built the Python FastAPI aggregate analytics & executive report service (`website/ai-analyzer`) with strict pre-Gemini PII gating, `<5` small-cell suppression, and deterministic fallback.<br>• Coordinated shared clinical rule governance (`app/rule-engine`), live full-stack integration verification, Git integration, and production readiness audits. |
| **Atharav Ghugare** | **Frontend Engineer** | • Engineered the Next.js 15 + React 19 + Tailwind CSS v4 Doctor and Supervisor Web Portals (`website/frontend`), reusable clinical UI components, and role-based layout guards.<br>• Implemented the dynamic collapsible Sidebar with frosted-glass pill highlights and CSS water-drop toggle animations, responsive views, and client-side caching/debouncing.<br>• Built Kotlin + Jetpack Compose Android UI screens (`app/frontend`), branding, photo capture, and multilingual strings (`en` / `hi` / `mr`). |
| **Atharv Tambe** | **Backend Engineer** | • Built the Node.js + Express + TypeScript modular monolith backend (`app/backend` & `website/backend`), JWT/HttpOnly cookie auth, RBAC middleware, and `/api/v1/portal/*`, `/api/v1/sync/*`, and `/api/v1/alerts/*` routes.<br>• Implemented the normalized Supabase PostgreSQL schema (`15` migrations, `67` tables, `ENABLE + FORCE ROW LEVEL SECURITY`) and `@swasthsetu/data-layer` repositories.<br>• Engineered the persistent TLS Upstash Redis driver (`RespRedisDriver`), PostgreSQL `SAVEPOINT` offline sync engine, and priority alert outbox pipeline. |

---

## 3. System Architecture

SwasthSetu follows a **modular monolith + specialized analytics sidecar** architecture rather than over-engineering premature microservices. Both Android and Web clients communicate strictly with the versioned Express API (`/api/v1/*`), while **PostgreSQL (Supabase)** remains the single authoritative source of truth.

```mermaid
flowchart TB
    subgraph Clients["Client Applications"]
        Android["ASHA Android App (Kotlin / Jetpack Compose + SQLite)"]
        Web["Doctor & Supervisor Portals (Next.js 15 / React 19 + BFF Proxy)"]
    end

    subgraph Core["Unified Backend & Shared Rules"]
        API["Modular Monolith API (Node.js + Express /api/v1/*)"]
        Rules["Deterministic Rule Engine (@swasthsetu/rule-engine)"]
    end

    subgraph Data["Authoritative Data, Cache & AI Analytics"]
        PG[("Supabase PostgreSQL\n15 Migrations • 67 Tables • Strict RLS")]
        Redis[("Upstash Redis (TLS)\nPersistent Socket Cache & Rate Limit")]
        AI["AI Cluster & Report Service\n(Python 3.14 + FastAPI + Privacy Gate)"]
        Gemini["Google Gemini API\n(De-identified Aggregate Prose Only)"]
    end

    Android -- "HTTPS Auth, Bootstrap & Batch Sync" --> API
    Web -- "HttpOnly Cookie BFF /api/portal/*" --> API
    API --> Rules
    API -- "Pooled TLS + RLS Context" --> PG
    API -- "Non-Patient Summaries & Rate Limits" --> Redis
    API -- "De-identified Village Counts Only" --> AI
    AI -- "PII Gate Passed + >=5 Cells" --> Gemini
```

### Priority Alert & Offline Sync Safety Flow

A core architectural requirement is that **critical `RED` / `ORANGE` alerts never wait on AI processing**, and **offline sync never drops or duplicates medical visits**.

```mermaid
sequenceDiagram
    participant ASHA as ASHA Phone (SQLite)
    participant API as Express Backend (/api/v1)
    participant DB as PostgreSQL (Supabase)
    participant AI as FastAPI + Gemini

    ASHA->>ASHA: Evaluate visit locally via AgeAwareRiskEngine
    ASHA->>API: POST /api/v1/sync/batches (clientBatchUuid + clientEventUuid)
    API->>DB: BEGIN + SET LOCAL ROLE swasthsetu_app + SAVEPOINT per item
    API->>DB: Insert health_visits + visit_vitals + risk_evaluations
    alt Risk is RED or ORANGE
        API->>DB: Atomic insert into priority_alert_outbox (bypassed_ai_pipeline = true)
    end
    DB-->>API: Item ACCEPTED ack
    API-->>ASHA: Per-item acknowledgments (only ACCEPTED cleared from pending queue)
    Note over API,AI: AI service is completely bypassed for patient triage alerts
    API->>AI: Optional aggregate cluster counts (>=5 cases, zero PII)
```

---

## 4. Technology Stack & Tools Used

| Layer | Technologies & Libraries (Verified Project Versions) | Architectural Purpose |
| :--- | :--- | :--- |
| **Web Frontend** | Next.js `15.5.29` (`next ^15.3.3`), React `^19.1.0`, TypeScript `^5.8.3`, Tailwind CSS `^4.1.8`, `lucide-react ^0.511.0`, `clsx`, `tailwind-merge` | Role-isolated Doctor & Supervisor dashboards, offline-reproducible production builds (`next start`, zero external Google Fonts), dynamic glassmorphic sidebar, SVG vitals charting, and Next.js API BFF proxy. |
| **Android Mobile App** | Kotlin `2.3.20`, Android Gradle Plugin `9.0.1`, Jetpack Compose BOM `2026.03.01`, Navigation 3 (`1.0.1`), `kotlinx-serialization-json 1.8.0`, Android SDK `android-36`, SQLite | Offline-first ASHA client with PIN lockout security, local SQLite (`SwasthSetuDbHelper`), local rule evaluator (`AgeAwareRiskEngine`), photo capture, and background retry sync queue. |
| **Backend API** | Node.js, Express `^4.21.2`, TypeScript `^5.8.3`, Helmet `^8.1.0`, `cookie-parser ^1.4.7`, `cors ^2.8.5` | Modular monolith exposing versioned `/api/v1/*` endpoints, HMAC-SHA256 / JWT auth, RBAC + PHC/village guards, correlation IDs, structured JSON logging, and rate limiting. |
| **Clinical Rule Engine** | Pure TypeScript (`@swasthsetu/rule-engine`) + JSON governance schema mirrored to `app/frontend/shared/` | Deterministic 4-tier triage (`GREEN | AMBER | ORANGE | RED`), 9 age groups (in days/months/years) + pregnancy overlay, physical activity/heat context, unit validation, and SHA-256 tamper checks. |
| **Primary Database** | PostgreSQL (Supabase), `pg ^8.13.3` (`@swasthsetu/data-layer`) | Normalized relational persistence across `67` tables (`0001`–`0015` migrations), UUID keys, UTC timestamps, append-only audit/visit logs, `ENABLE + FORCE ROW LEVEL SECURITY`, and transactional `SAVEPOINT` sync. |
| **Caching Layer** | Upstash Redis (`rediss://` TLS) + custom persistent socket `RespRedisDriver` + L1 in-memory TTL caches | Optional fail-open caching for non-patient dashboard/village/task summaries, sliding-window rate limiting, and JWT revocation lookup; PostgreSQL remains authoritative if Redis is unavailable. |
| **AI & Analytics Service** | Python `3.14`, FastAPI `0.115.14`, Pydantic `2.13.5`, Uvicorn `0.30.6`, `httpx 0.27.2`, Google Gemini API | Strictly aggregate epidemiological anomaly scoring (z-score / baseline comparison), small-cell (`<5`) suppression, executive Markdown report synthesis, and non-blocking deterministic fallback. |
| **Tooling & QA** | ESLint `^9.28.0`, Prettier `^3.5.3`, Node built-in test runner (`node --test`), Python `unittest`, Gradle `9.1.0` + JUnit `4.13.2` + Android Lint, Git / GitHub | Automated typechecking, static analysis, lint checks, unit/integration test suites, and live end-to-end API smoke benchmarks. |

---

## 5. Key Implemented Modules & Technical Highlights

### A. Database Architecture & Security (`database/`)
- **67 Relational Tables Across 15 Sequential Migrations:** Covers organizations, PHCs, villages, role-based assignments (`DOCTOR`, `SUPERVISOR`, `ASHA_WORKER`, `SYSTEM_ADMIN`), households, members (without collecting Aadhaar numbers), append-only `health_visits`, `visit_vitals`, `visit_activity_contexts`, `risk_evaluations`, `referrals`, `doctor_advice`, `response_tasks`, `advisories`, `outbreak_analyses`, `sync_batches`, `audit_events`, and `priority_alert_outbox`.
- **Database-Enforced Isolation:** Every public table enforces `ENABLE + FORCE ROW LEVEL SECURITY` using `SET LOCAL ROLE swasthsetu_app` and transaction-scoped `app.current_user_id`.
- **Connection Roundtrip Optimization:** Batched `BEGIN; SET LOCAL ROLE swasthsetu_app;` and combined `set_config` calls in `PoolManager` reduced remote Supabase transaction setup roundtrips by half.

### B. Shared Age-Aware & Activity-Aware Rule Engine (`app/rule-engine`)
- **Exact Age & Maternal Stratification:** Automatically resolves exact age in days/months/years into 9 age groups (`0–6d`, `7–59d`, `2–11m`, `1–4y`, `5–9y`, `10–17y`, `18–39y`, `40–64y`, `65+y`) plus pregnancy/postpartum overlays without allowing manual age-group overrides.
- **Clinical Governance & Fail-Closed Guard:** Includes `validate-clinical-rules.mjs` and generated [CLINICAL_SIGN_OFF_PACKET.md](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/app/rule-engine/CLINICAL_SIGN_OFF_PACKET.md) auditing all `19` rules (`17` `REFERENCE_ONLY`, `2` `NEEDS_CLINICAL_REVIEW`) with exact SHA-256 parity with Android (`app/frontend/shared/age-screening-rules.v1.json`). `PRODUCTION_CLINICAL` evaluation blocks unapproved rule sets (`409 UNAPPROVED_RULE_SET`) until formal Medical Officer approval.

### C. Privacy-Preserving AI Cluster Analyzer & Report Maker (`website/ai-analyzer`)
- **Pre-Gemini Privacy Gate (`privacy_gate.py`):** Pydantic `extra="forbid"` rejects unknown fields; key/regex inspection rejects patient names, phone numbers, emails, GPS coordinates, Aadhaar numbers, household/worker IDs, or free-text clinical notes with `HTTP 422 PRIVACY_POLICY_VIOLATION`.
- **Epidemiological Guardrails:** Enforces `<5` small-cell suppression, refuses attack-rate calculation without a valid population denominator (`>=10`), strips unauthorized diagnostic phrasing from Gemini output, and falls back deterministically if `GEMINI_API_KEY` is absent or requests time out.

### D. High-Responsiveness Web Portal & Glassmorphic UI (`website/frontend`)
- **Offline Reproducible Builds:** Replaced `next/font/google` build-time network fetches with local/system font stacks so `next build` compiles all `32` routes cleanly inside network-isolated environments.
- **Dynamic Collapsible Sidebar:** Smooth `cubic-bezier(0.22, 1, 0.36, 1)` width transitions (`256px` ↔ `84px`), frosted-glass active pills, persistent `localStorage` state, smooth mobile drawer transitions, and a rounded frosted-glass toggle button with concentric CSS water-drop ripples and liquid morphing (`globals.css`).
- **Multi-Layer Caching Optimization:** Eliminated redundant per-command TLS handshakes in `RespRedisDriver` by reusing a persistent authenticated TLS socket, added `10s` L1 backend caches + single-SQL CTE/`UNION ALL` queries in `portal.routes.ts`, and added a `20s` singleton client cache + `220ms` filter debouncing in `HttpPortalService` / `TriageQueueView`.

---

## 6. Verification, Testing & Performance Results

All checks listed below were executed and observed directly on the finalized codebase:

| Verification Target | Outcome | Details |
| :--- | :--- | :--- |
| **PostgreSQL Migrations (`validate-migrations.mjs`)** | **PASS** | `15` sequential migrations, `67` tables, RLS/policy validation clean. |
| **Data Layer & Redis (`@swasthsetu/data-layer`)** | **17 / 17 PASS** | Repositories, `SAVEPOINT` sync, fail-open Redis, `RespRedisDriver`, domain validators. |
| **Clinical Rule Engine (`@swasthsetu/rule-engine`)** | **20 / 20 PASS** | `typecheck`, `lint`, Part 12 clinical matrix (Scenarios `1–25`), `validate:clinical` (`19` rules + Android parity). |
| **Backend API (`@swasthsetu/backend` & `website/backend`)** | **10 / 10 PASS** | `typecheck`, `build`, Auth, RBAC, PHC/village isolation, outbox alerts, portal caching, batch sync. |
| **Next.js Web Frontend (`website/frontend`)** | **18 / 18 PASS** | `typecheck`, `lint`, unit/BFF/cache tests, and offline production `next build` (`32` routes). |
| **Python FastAPI AI Analyzer (`website/ai-analyzer`)** | **6 / 6 PASS** | PII `422` rejection, `<5` cell suppression, denominator guards, Markdown reports, timeout fallback. |
| **Android Mobile App (`app/frontend`, SDK `36`)** | **10 / 10 PASS** | Non-cached `testDebugUnitTest`, `lintDebug` (`0` errors), and `assembleDebug` (`app-debug.apk`, `20.34 MB`). |
| **Live Full-Stack E2E Integration (`verify-live-portal-workflows.mjs`)** | **32 / 32 PASS** | Live Next.js `:3000` → Express `:4000` → Supabase PostgreSQL + Upstash Redis + FastAPI `:8001` (Doctor & Supervisor reads, writes, search isolation, `403` RBAC). |

**Total Automated Unit & Integration Tests Observed Passing:** **80 / 80** across 6 test suites, plus **32 / 32** live end-to-end assertions.

### Measured Latency Optimization Benchmarks

| Operation (Measured Through `http://127.0.0.1:3000`) | Cold / Before | After Optimization (Warm) | Improvement Drivers |
| :--- | :--- | :--- | :--- |
| **SSR Page Switches (`/doctor`, `/triage`, `/watchlist`, `/outbreak-insights`)** | `1–3s+` (`next dev` lazy compile) | **`23–42 ms`** (`next start`) | Pre-built production Next.js server & Link prefetching |
| **Doctor Overview (`/api/portal/doctor/overview`)** | `1897 ms` (cold SQL) | **`41 ms`** (warm Redis/L1) | Persistent TLS `RespRedisDriver`, L1 cache, single CTE SQL |
| **Villages Summary (`/api/portal/portal/villages`)** | `1665 ms` (cold SQL) | **`65 ms`** (warm Redis/L1) | Persistent TLS Redis + write invalidation |
| **Outbreak Insights (`/api/portal/analytics/outbreak-insights`)** | `1474 ms` (cold SQL) | **`43 ms`** (warm Redis/L1) | Persistent TLS Redis + client singleton cache (`<1ms` revisit) |

---

## 7. Engineering Challenges Solved

1. **Browser `Illegal invocation` on `fetch`:** `HttpPortalService` previously stored `fetch` directly on an instance property, binding `this` to the class instance and throwing a browser `TypeError`. Fixed by wrapping `globalThis.fetch` and dereferencing before invocation.
2. **Per-Command TLS Handshake Latency on Upstash Redis:** Opening a fresh `tls.connect` + `AUTH` per Redis call added `200–400ms` per middleware/cache check. Solved by refactoring `RespRedisDriver` into a queued, persistent authenticated TLS socket with idle cleanup (`unref()`).
3. **Production Auth Cookies Over Local HTTP (`next start`):** Switching from `next dev` to `next start` caused `SESSION_SECRET` and `Secure` cookie rejections over local HTTP. Fixed by adding `SESSION_SECRET` environment configuration and request-protocol-aware `useSecureCookies` detection.
4. **Live PostgreSQL Schema Alignment & `UNION ALL` Syntax:** Live end-to-end workflow testing uncovered column mismatches (`approx_age_years`, `doctor_village_assignments.scheduled_start_at`, `doctor_advice.doctor_user_id`) and unparenthesized `UNION ALL ... LIMIT` syntax errors—all caught and verified via live Supabase runs.
5. **Android SDK & Lint Environment Resolution:** Resolved missing `android-36` platform and Gradle Windows `PropertyEscape` lint failures in `local.properties` (including `--no-build-cache` verification) to achieve `0` lint errors and a clean debug APK.

---

## 8. Technical Skills Learned During the Internship

- **Full-Stack Modular Architecture:** Designing clean separation across Web BFF, Express modular monolith, repository abstractions, and mobile offline clients without premature microservice sprawl.
- **Database Engineering & Row-Level Security:** Writing normalized PostgreSQL schemas (`67` tables), enforcement via `ENABLE + FORCE ROW LEVEL SECURITY`, transactional `SAVEPOINT` error isolation for partial batch sync, and query/roundtrip optimization.
- **Healthcare Privacy & AI Safety Engineering:** Implementing deterministic clinical rule engines with SHA-256 governance, strict pre-LLM PII filtering (Pydantic `extra="forbid"`, regex scanning, small-cell suppression), and safe non-blocking AI fallbacks.
- **Offline-First Mobile Development (Android):** Building resilient SQLite-backed mobile workflows with client-generated UUIDs, rule freshness detection, and explicit server acknowledgment semantics.
- **Performance Profiling & Production Readiness:** Diagnosing WAN TLS handshake and transaction roundtrip bottlenecks using request correlation logs, implementing multi-tier caching with strict mutation invalidation, and eliminating build-time external dependencies.
- **Team Collaboration & Engineering Governance:** Coordinating multi-role workflows across Frontend, Backend, and AI tracks on Git/GitHub (`feature integration`, clean `.gitignore` secret hygiene, and evidence-backed verification reporting).

---

## 9. Known Limitations & Next Steps Before Production Launch

1. **Qualified Medical Officer Sign-Off:** `ref-v1.0.0-draft` rules require clinical validation (including Maharashtra NHM/IMNCI alignment and pediatric BP percentile lookup tables) and formal `/api/v1/rules/approve` → `/api/v1/rules/activate` approval.
2. **Mobile Live-Sync Payload Alignment:** `SyncEngine.kt` currently defaults to offline `MOCK` mode (`http://10.0.2.2:4000`) and needs `householdId` mapping, dynamic device registration, and `/portal/triage-queue` join onto `risk_evaluations` completed prior to field sync trials.
3. **Production Deployment Infrastructure:** Cloud hosting (Next.js + Express + FastAPI behind HTTPS), staging `10,000 ASHA × 20 visits/day` load benchmarks (`LOAD_TEST_PLAN.md`), pg_dump disaster-recovery drills, and Android SQLCipher key provisioning remain scheduled pre-launch milestones.
