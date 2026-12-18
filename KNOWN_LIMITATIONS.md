# SwasthSetu — Known Limitations & External Blockers

Every remaining limitation is documented candidly so stakeholders do not mistake development/staging verification for full clinical or production certification.

1. **Clinical Rule Set Requires Qualified Medical Officer Approval Before Live Patient Care:**
   - [reference-screening-rules.v1.json](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/app/rule-engine/rules/reference-screening-rules.v1.json) (`ref-v1.0.0-draft`) and its mirrored Android bundle (`app/frontend/shared/age-screening-rules.v1.json`) contain `19` draft threshold rules (`17` marked `REFERENCE_ONLY` and `2` marked `NEEDS_CLINICAL_REVIEW`).
   - Calling the evaluation engine in `PRODUCTION_CLINICAL` mode intentionally fails closed with `UNAPPROVED_RULE_SET (409)` until a qualified Medical Officer completes [CLINICAL_SIGN_OFF_PACKET.md](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/app/rule-engine/CLINICAL_SIGN_OFF_PACKET.md) (including verification of pediatric BP percentile tables, Maharashtra NHM/IMNCI alignments, and calibration checks) and runs `/api/v1/rules/approve` -> `/api/v1/rules/activate`.

2. **Android Instrumentation & Device UI Verification Pending Physical/Emulator Run:**
   - Local SDK Platform `android-36` is installed, `testDebugUnitTest` (`10 / 10`), `lintDebug` (`0` errors), and `assembleDebug` (`app-debug.apk`, `20.34 MB`) all pass cleanly.
   - Instrumented Android UI/SQLite tests (`connectedDebugAndroidTest`) and physical-device Wi-Fi sync (`http://<PC-LAN-IP>:4000`) require running against a connected emulator or physical Android device (default `sync_api_url` in SQLite seed is emulator loopback `http://10.0.2.2:4000`).

3. **Large-Scale Database Benchmarking & Backup Restore Drill Pending:**
   - Live Supabase PostgreSQL (67 tables) and Upstash Redis (`RespRedisDriver` over TLS) have been exercised across unit and live workflow tests, and `RedisCacheService` fails open cleanly if Redis is unreachable.
   - High-volume throughput (`10,000 ASHA × 20 visits/day`) in `database/LOAD_TEST_PLAN.md` and timed pg_dump restore verification against staging infrastructure remain unmeasured until run on dedicated staging capacity.

4. **Production Security, Legal & Device Encryption Prerequisites:**
   - Production TLS termination, Android SQLCipher keystore key provisioning, formal DPDP legal/retention period sign-off (`SWASTHSETU_DATA_RETENTION_POLICY.md`), and production credential rotation must be completed before onboarding real patient records.
   - Automated Chrome DevTools DOM inspection during this session was unavailable because `DevToolsActivePort` was not enabled on the local browser profile; API/SSR HTTP flows were verified programmatically via `verify-live-portal-workflows.mjs` instead.
