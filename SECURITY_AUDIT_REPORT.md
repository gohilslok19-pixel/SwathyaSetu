# SwasthSetu — Security Audit Report (Phase 6 / Phase 15)

## 1. Security Controls Verified in Code & Tests

### Authentication & Session Security
- **Server-Derived Roles:** Web login (`website/frontend/src/app/api/auth/login/route.ts`) and Express auth (`app/backend/src/modules/auth/auth.service.ts`) ignore client-supplied role/user IDs and verify credentials server-side.
- **Password & PIN Hashing:** Backend uses salted `scrypt` (`verifySecret`); Android `PinSecurityManager` uses salted PBKDF2 (`10,000` iterations), constant-time `MessageDigest.isEqual`, and 5-attempt lockout (15 minutes).
- **Signing & Revocation:** Express JWT tokens (`HS256`) require `>= 32`-char `JWT_SECRET` in staging/production (`loadBackendConfig` fails closed); logout revokes `jti` across Redis (`HybridTokenRevocationStore`) with bounded in-memory fallback. Web session cookies use pure Web-Crypto HMAC-SHA256 (`crypto.subtle`) and fail closed in production if `SESSION_SECRET` is weak/missing.
- **Production Demo Guard:** `ENABLE_DEV_DEMO_AUTH=true` throws `ConfigurationError` at startup if `APP_ENV` / `NODE_ENV` is `staging` or `production`.

### Authorization, RBAC & Data Privacy
- **Three-Layer Access Enforcement:** Next.js `middleware.ts` checks route prefix (`/doctor/*`, `/supervisor/*`), Express `authenticate` + `requireRoles` validates JWT & roles, and PostgreSQL enforces `ENABLE` + `FORCE RLS` via `swasthsetu_app`.
- **Supervisor Isolation Verified Live:**
  - Doctor endpoints return `403` to Supervisors; Supervisor endpoints return `403` to Doctors.
  - `/api/v1/search` returns `0` `PATIENT` items for Supervisors (`verify-live-portal-workflows.mjs`).
  - `/api/v1/alerts/priority` and `/api/auth/notifications` return de-identified catchment alerts (`patientId: undefined`, `alertReasons: []`) to Supervisors.
- **AI Privacy Gate (`website/ai-analyzer` & `AnalyticsBridgeService`):**
  - Strictly aggregate/de-identified payloads only; small-cell counts `< 5` suppressed; denominator missing guard enforced (`test_ai_service.py` `6/6` pass).
  - Never receives patient names, phone numbers, exact GPS, Aadhaar, patient/household/worker IDs, or free-text clinical notes.
  - AI output cannot set or override RED/ORANGE/AMBER/GREEN risk levels.
- **Transport & Android Manifest Hardening (Fixed During Audit):**
  - Updated `app/frontend/app/src/main/AndroidManifest.xml` to `android:usesCleartextTraffic="false"` and `android:allowBackup="false"`, scoping `usesCleartextTraffic="true"` strictly to `app/frontend/app/src/debug/AndroidManifest.xml` for debug emulator/LAN work.
  - Confirmed zero `android.util.Log` / `println(` statements leaking PII in Kotlin files.

### HTTP & API Hardening
- Helmet headers, bounded JSON body limit (`256kb`), CORS restriction in staging/production (`CORS_ORIGINS` env), IP/user rate limiting (`createRateLimiter`), parameterized PostgreSQL SQL (`$1, $2...`), and sanitized SQLSTATE error mapping (`mapPgErrorToAppError`).

---

## 2. Open Security Gaps Requiring Action Before Public Production

| Finding ID | Severity | Finding & Impact | Required Action |
| --- | --- | --- | --- |
| **SEC-01** | **High** | Android local SQLite (`SwasthSetuDbHelper`) persists records and `session_token` without SQLCipher key-encrypted database file provisioning yet. | Encrypt local database at rest using SQLCipher backed by Android Keystore before field rollout on real devices. |
| **SEC-02** | **High** | Local `database/.env` sets `DB_SSL_REJECT_UNAUTHORIZED=false` for local pooler convenience. | Enforce `DB_SSL_REJECT_UNAUTHORIZED=true` + verified `DB_SSL_CA_PATH` in staging and production environments. |
| **SEC-03** | **Medium** | `CORS_ORIGINS` in `app/backend/src/app.ts` allows dev tunnel domains only when `appEnv === "development"`; production requires strict explicit origin configuration and API WAF/TLS termination. | Configure explicit production `CORS_ORIGINS` + Cloudflare WAF/rate-limit rules. |
| **SEC-04** | **Medium** | Android release build keystore / Play Integrity / APK signature verification is not yet provisioned for production distribution. | Provision guarded release signing keystore and point Android release buildConfig strictly at `https://api...`. |
