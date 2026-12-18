# SwasthSetu — Final Project Audit

**Audit Date:** 2026-12-18  
**Auditor Role:** Lead Software Architect & Full-Stack / Database / Security Engineering Lead

---

## 1. Executive Architecture Summary

SwasthSetu is organized cleanly into domain stacks (`app/`, `website/`, and `database/`) serving rural field screening and PHC coordination without introducing unnecessary microservices:

- **Web Portal (`website/frontend/`):** Next.js 15 + React 19 + TypeScript + Tailwind v4 role-isolated dashboards for PHC **Doctors** and **Block Supervisors**, compiling offline across **32 routes** without build-time external Google Fonts dependencies, backed by `HttpPortalService` (`NEXT_PUBLIC_DATA_MODE=api`) and synthetic `MockPortalService`.
- **Unified Backend (`app/backend/` & `website/backend/`):** Node.js + Express + TypeScript modular monolith serving `/api/v1/*` for both Web & Mobile, with JWT/HttpOnly cookies, server-enforced RBAC + PHC/village authorization, `/api/v1/portal/*`, `/api/v1/alerts/priority`, correlation IDs, rate limiting, and structured logs.
- **Shared Deterministic Rule Engine (`app/rule-engine/`):** Pure TypeScript, zero-network, age-in-days & activity/heat-aware screening triage classifier (`GREEN`, `AMBER`, `ORANGE`, `RED`) with SHA-256 tamper verification, clinical governance workflow, deterministic template explanations, and `validate:clinical` governance auditing (`CLINICAL_SIGN_OFF_PACKET.md`).
- **Database & Cache (`database/`):** Supabase PostgreSQL (**15 versioned migrations, 67 tables**, `ENABLE + FORCE ROW LEVEL SECURITY` on all tables, least-privilege `swasthsetu_app` role) + Upstash Redis (`RespRedisDriver` over TLS with fail-open PostgreSQL fallback).
- **Android Mobile App (`app/frontend/` & `app/local-database/`):** Kotlin / Jetpack Compose offline-first field client backed by local SQLite (`SwasthSetuDbHelper`), local `AgeAwareRiskEngine.kt`, idempotent `clientEventUuid` queue, and pull-sync rule freshness warnings targeting Android SDK `android-36`.
- **AI & Epidemiological Analytics (`website/ai-analyzer/`):** Python 3.14 + FastAPI aggregate-only cluster anomaly engine and executive report maker with a strict pre-Gemini privacy gate, small-cell (`<5`) suppression, and non-blocking deterministic fallback.

---

## 2. Verification Matrix Across Non-Negotiable Rules

| Domain Requirement | Architectural & Code Verification | Status |
| :--- | :--- | :--- |
| **Screening Support Only (No Diagnosis / No Prescriptions)** | UI banners, `OutbreakInsightsView`, `DoctorAdviceView`, rule engine explanations, and `website/ai-analyzer` prohibit diagnostic conclusions and prescription workflows. | **Verified** |
| **Zero AI Risk Override** | `RED`/`ORANGE`/`AMBER`/`GREEN` tiers are computed solely by deterministic rules (`@swasthsetu/rule-engine` and `AgeAwareRiskEngine.kt`). AI `/health` asserts `determinesPatientRisk: false`. | **Verified** |
| **Priority Alert Outbox & AI Bypass** | Migration `0015_priority_alert_outbox.sql` (`CHECK (bypassed_ai_pipeline = true)`), atomic outbox insert in `PostgresVisitRepository`, and `/api/v1/alerts/priority` reconnect catch-up tested cleanly. | **Verified** |
| **Privacy Gate Before Gemini** | `website/ai-analyzer/app/privacy_gate.py` enforces Pydantic `extra="forbid"`, rejects PII keys and regex patterns (`422`), and enforces `<5` small-cell suppression across analytics & reports. | **Verified** |
| **Role & Area Data Isolation** | PostgreSQL RLS (`app_can_access_village`, `app_has_role`), Express `requireRoles`, Next.js `middleware.ts`, and live smoke tests verify Supervisor exclusion from patient routes (`403`) & zero patient search leaks. | **Verified** |
| **Clinical Governance Fail-Closed Safety** | `validate:clinical` and `PRODUCTION_CLINICAL` tests verify all `19` draft rules stay `DRAFT` (`17` `REFERENCE_ONLY`, `2` `NEEDS_CLINICAL_REVIEW`) with exact Android parity until Medical Officer sign-off. | **Verified** |
| **Reproducible Builds & Android SDK Verification** | Offline `website/frontend` production `next build` (`32` routes, no Google Fonts fetch) and `app/frontend` Gradle (`android-36`, `10/10` JUnit, `lintDebug`, `assembleDebug`) both succeed cleanly. | **Verified** |

---

## 3. Production Readiness Assessment

**Current Verdict:** **NOT YET PRODUCTION-CERTIFIED (Engineering Verification Passed; Clinical & Operational Sign-Offs Pending)**

All **80 / 80** automated unit/integration tests and **32 / 32** live full-stack Doctor/Supervisor assertions pass after the final code edits, Android debug APK compiles with zero lint errors, and offline Next.js production builds pass reproducibly. Live deployment with real patient records must still **wait** for:
1. Qualified Medical Officer validation and formal `APPROVE` -> `ACTIVATE` governance transition of screening thresholds (`CLINICAL_SIGN_OFF_PACKET.md` / `KNOWN_LIMITATIONS.md` §1).
2. Staging load testing, live backup restore drills, production TLS + SQLCipher keystore provisioning, and institutional legal/retention policy approval (`KNOWN_LIMITATIONS.md` §3–4).
