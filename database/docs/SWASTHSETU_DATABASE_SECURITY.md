# SwasthSetu — Database Security Architecture (Phase B)

## 1. Defense-in-Depth Authorization Model

SwasthSetu enforces access control at three independent layers so UI state or client requests can never bypass permissions:

1. **Identity Layer (Auth Integration):**
   - Supports Supabase JWT claims (`request.jwt.claim.sub` / `request.jwt.claims` mapped to `users.auth_user_id`) and trusted backend server transaction context (`SET LOCAL app.current_user_id` for the non-PostgREST `swasthsetu_app` role).
   - Direct PostgREST roles (`anon`, `authenticated`) are explicitly prevented from honoring `app.current_user_id`; they must present a verified JWT.
2. **Database Role & Least-Privilege Layer (`0009_security_functions_and_roles.sql`):**
   - `swasthsetu_app` is `NOLOGIN`, `NOSUPERUSER`, `NOCREATEDB`, `NOCREATEROLE`, `NOINHERIT`, and `NOBYPASSRLS`.
   - `swasthsetu_app` has no `DELETE` privileges on any table and no access to `schema_migrations`.
3. **Row Level Security Layer (`0010_rls_policies.sql`):**
   - `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` are enabled on **all 62 tables** (`schema_migrations` + 61 core tables).
   - Unauthenticated or deactivated users (`users.status <> 'ACTIVE'`) resolve `app_current_user_id()` to `NULL`, causing every policy to fail closed.

---

## 2. SECURITY DEFINER Hardening

All authorization helper functions (`app_current_auth_sub`, `app_current_user_id`, `app_is_active_user`, `app_has_role`, `app_has_permission`, `app_can_access_organization`, `app_can_access_phc`, `app_can_access_village`, `app_can_access_patient_clinical`, `app_user_in_supervisor_org`) follow strict PostgreSQL hardening:

- Fixed `SET search_path = public, pg_temp` to block search-path hijacking.
- Zero dynamic SQL (`EXECUTE`).
- `REVOKE ALL ... FROM PUBLIC` with explicit `GRANT EXECUTE` only to `swasthsetu_app` (and `authenticated` when present on Supabase).
- Read-only (`STABLE`) evaluation avoiding RLS infinite recursion on `users` and assignment tables.

---

## 3. Secret & Key Hygiene

- **Service Role Key (`SUPABASE_SERVICE_ROLE_KEY`):** Server-only; never exposed in `NEXT_PUBLIC_*`, browser bundles, Android code, or Git.
- **Ordinary App Traffic:** Should use least-privilege `swasthsetu_app` connection credentials rather than `service_role` bypass credentials wherever possible.
- **MFA & Session Lifecycle:** Privileged administrative roles (`SYSTEM_ADMIN`, `SUPERVISOR`) should require MFA in production Supabase/IdP configuration, with server-side session revocation on logout or account deactivation.

---

## 4. Audit & Accountability

- `audit_events`, `security_events`, `login_events`, `access_denied_events`, `data_export_events`, and `referral_status_history` are protected against `UPDATE` and `DELETE` by triggers (`0008`) and have no `UPDATE`/`DELETE` RLS policies (`0010`).
- Sensitive credentials, JWTs, passwords, and full clinical notes must never be written into audit metadata.
