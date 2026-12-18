-- =============================================================================
-- Migration: 0009_security_functions_and_roles.sql
-- Purpose:   Least-privilege database role setup, safe SECURITY DEFINER scope
--            helpers (with fixed search_path and no dynamic SQL), and audit
--            helper functions for Phase B authorization.
-- =============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Least-Privilege Application Role (subject to RLS, no superuser/bypassrls)
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'swasthsetu_app') THEN
    CREATE ROLE swasthsetu_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO swasthsetu_app;

-- Grant data manipulation to application role; RLS restricts exact rows/columns.
GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO swasthsetu_app;
-- Never allow swasthsetu_app to inspect or alter migration metadata directly
REVOKE ALL ON TABLE schema_migrations FROM swasthsetu_app;
-- Never allow swasthsetu_app to DELETE from any table by default; controlled soft-archive/append-only applies
REVOKE DELETE ON ALL TABLES IN SCHEMA public FROM swasthsetu_app;

-- Grant usage on sequences if any exist in future
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO swasthsetu_app;

-- ---------------------------------------------------------------------------
-- 2. Safe Identity & Context Helpers
--    Supports:
--      a) Supabase JWT context (request.jwt.claim.sub / request.jwt.claims)
--      b) Trusted backend role (swasthsetu_app) transaction-local setting:
--         SET LOCAL app.current_user_id = '<uuid>';
--    Note: Direct PostgREST roles ('anon', 'authenticated') cannot use
--    app.current_user_id; they must authenticate via verified JWT claims.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app_current_auth_sub()
RETURNS UUID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  sub_text TEXT;
  claims_text TEXT;
BEGIN
  sub_text := NULLIF(current_setting('request.jwt.claim.sub', true), '');
  IF sub_text IS NOT NULL THEN
    RETURN sub_text::UUID;
  END IF;

  claims_text := NULLIF(current_setting('request.jwt.claims', true), '');
  IF claims_text IS NOT NULL THEN
    RETURN NULLIF(claims_text::JSONB ->> 'sub', '')::UUID;
  END IF;

  RETURN NULL;
EXCEPTION
  WHEN invalid_text_representation THEN
    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION app_current_user_id()
RETURNS UUID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  explicit_user_id TEXT;
  auth_sub UUID;
  resolved_user_id UUID;
BEGIN
  -- Only non-PostgREST server roles may supply transaction-scoped app.current_user_id
  IF current_user NOT IN ('anon', 'authenticated') THEN
    explicit_user_id := NULLIF(current_setting('app.current_user_id', true), '');
    IF explicit_user_id IS NOT NULL THEN
      SELECT u.id INTO resolved_user_id
      FROM public.users u
      WHERE u.id = explicit_user_id::UUID
        AND u.status = 'ACTIVE';
      RETURN resolved_user_id;
    END IF;
  END IF;

  auth_sub := public.app_current_auth_sub();
  IF auth_sub IS NOT NULL THEN
    SELECT u.id INTO resolved_user_id
    FROM public.users u
    WHERE u.auth_user_id = auth_sub
      AND u.status = 'ACTIVE';
    RETURN resolved_user_id;
  END IF;

  RETURN NULL;
EXCEPTION
  WHEN invalid_text_representation THEN
    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION app_is_active_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT public.app_current_user_id() IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION app_has_role(target_role_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_role_assignments ura
    JOIN public.roles r ON r.id = ura.role_id
    JOIN public.users u ON u.id = ura.user_id
    WHERE ura.user_id = public.app_current_user_id()
      AND ura.is_active = true
      AND u.status = 'ACTIVE'
      AND r.code = target_role_code
  );
$$;

CREATE OR REPLACE FUNCTION app_has_permission(target_permission_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_role_assignments ura
    JOIN public.role_permissions rp ON rp.role_id = ura.role_id
    JOIN public.permissions p ON p.id = rp.permission_id
    JOIN public.users u ON u.id = ura.user_id
    WHERE ura.user_id = public.app_current_user_id()
      AND ura.is_active = true
      AND u.status = 'ACTIVE'
      AND p.code = target_permission_code
  );
$$;

-- ---------------------------------------------------------------------------
-- 3. Organizational, PHC, Village, and Patient Scoping Helpers
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app_can_access_organization(target_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    public.app_has_role('SYSTEM_ADMIN')
    OR EXISTS (
      SELECT 1
      FROM public.supervisor_profiles sp
      WHERE sp.user_id = public.app_current_user_id()
        AND sp.organization_id = target_org_id
    )
    OR EXISTS (
      SELECT 1
      FROM public.user_phc_assignments upa
      JOIN public.phcs ph ON ph.id = upa.phc_id
      WHERE upa.user_id = public.app_current_user_id()
        AND upa.is_active = true
        AND ph.organization_id = target_org_id
    )
    OR EXISTS (
      SELECT 1
      FROM public.user_village_assignments uva
      JOIN public.villages v ON v.id = uva.village_id
      JOIN public.phcs ph ON ph.id = v.phc_id
      WHERE uva.user_id = public.app_current_user_id()
        AND uva.is_active = true
        AND ph.organization_id = target_org_id
    );
$$;

CREATE OR REPLACE FUNCTION app_can_access_phc(target_phc_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    public.app_has_role('SYSTEM_ADMIN')
    OR EXISTS (
      SELECT 1
      FROM public.user_phc_assignments upa
      WHERE upa.user_id = public.app_current_user_id()
        AND upa.phc_id = target_phc_id
        AND upa.is_active = true
    )
    OR EXISTS (
      SELECT 1
      FROM public.supervisor_profiles sp
      JOIN public.phcs ph ON ph.organization_id = sp.organization_id
      WHERE sp.user_id = public.app_current_user_id()
        AND ph.id = target_phc_id
    );
$$;

CREATE OR REPLACE FUNCTION app_can_access_village(target_village_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    public.app_has_role('SYSTEM_ADMIN')
    OR EXISTS (
      SELECT 1
      FROM public.user_village_assignments uva
      WHERE uva.user_id = public.app_current_user_id()
        AND uva.village_id = target_village_id
        AND uva.is_active = true
    )
    OR EXISTS (
      SELECT 1
      FROM public.user_phc_assignments upa
      JOIN public.villages v ON v.phc_id = upa.phc_id
      WHERE upa.user_id = public.app_current_user_id()
        AND upa.is_active = true
        AND v.id = target_village_id
    )
    OR EXISTS (
      SELECT 1
      FROM public.supervisor_profiles sp
      JOIN public.phcs ph ON ph.organization_id = sp.organization_id
      JOIN public.villages v ON v.phc_id = ph.id
      WHERE sp.user_id = public.app_current_user_id()
        AND v.id = target_village_id
    );
$$;

-- Strict clinical patient visibility:
--   - SYSTEM_ADMIN: yes (auditable)
--   - DOCTOR: assigned PHC covering patient's village
--   - ASHA_WORKER: actively assigned to patient's village
--   - SUPERVISOR: denied raw patient records by default (defaults to aggregates)
CREATE OR REPLACE FUNCTION app_can_access_patient_clinical(target_patient_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    public.app_has_role('SYSTEM_ADMIN')
    OR EXISTS (
      SELECT 1
      FROM public.household_members hm
      WHERE hm.id = target_patient_id
        AND (
          (
            public.app_has_role('ASHA_WORKER')
            AND EXISTS (
              SELECT 1
              FROM public.user_village_assignments uva
              WHERE uva.user_id = public.app_current_user_id()
                AND uva.village_id = hm.village_id
                AND uva.is_active = true
            )
          )
          OR (
            public.app_has_role('DOCTOR')
            AND EXISTS (
              SELECT 1
              FROM public.user_phc_assignments upa
              JOIN public.villages v ON v.phc_id = upa.phc_id
              WHERE upa.user_id = public.app_current_user_id()
                AND upa.is_active = true
                AND v.id = hm.village_id
            )
          )
        )
    );
$$;

-- Helper to check whether a target user belongs to the current supervisor's organization
CREATE OR REPLACE FUNCTION app_user_in_supervisor_org(target_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.supervisor_profiles sp
    WHERE sp.user_id = public.app_current_user_id()
      AND (
        EXISTS (
          SELECT 1
          FROM public.user_phc_assignments upa
          JOIN public.phcs ph ON ph.id = upa.phc_id
          WHERE upa.user_id = target_user_id
            AND ph.organization_id = sp.organization_id
        )
        OR EXISTS (
          SELECT 1
          FROM public.user_village_assignments uva
          JOIN public.villages v ON v.id = uva.village_id
          JOIN public.phcs ph ON ph.id = v.phc_id
          WHERE uva.user_id = target_user_id
            AND ph.organization_id = sp.organization_id
        )
        OR EXISTS (
          SELECT 1
          FROM public.supervisor_profiles target_sp
          WHERE target_sp.user_id = target_user_id
            AND target_sp.organization_id = sp.organization_id
        )
      )
  );
$$;

-- Restrictive EXECUTE privileges on all SECURITY DEFINER helpers
REVOKE ALL ON FUNCTION app_current_auth_sub() FROM PUBLIC;
REVOKE ALL ON FUNCTION app_current_user_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION app_is_active_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION app_has_role(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_has_permission(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_can_access_organization(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_can_access_phc(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_can_access_village(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_can_access_patient_clinical(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_user_in_supervisor_org(UUID) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION app_current_auth_sub() TO swasthsetu_app;
GRANT EXECUTE ON FUNCTION app_current_user_id() TO swasthsetu_app;
GRANT EXECUTE ON FUNCTION app_is_active_user() TO swasthsetu_app;
GRANT EXECUTE ON FUNCTION app_has_role(TEXT) TO swasthsetu_app;
GRANT EXECUTE ON FUNCTION app_has_permission(TEXT) TO swasthsetu_app;
GRANT EXECUTE ON FUNCTION app_can_access_organization(UUID) TO swasthsetu_app;
GRANT EXECUTE ON FUNCTION app_can_access_phc(UUID) TO swasthsetu_app;
GRANT EXECUTE ON FUNCTION app_can_access_village(UUID) TO swasthsetu_app;
GRANT EXECUTE ON FUNCTION app_can_access_patient_clinical(UUID) TO swasthsetu_app;
GRANT EXECUTE ON FUNCTION app_user_in_supervisor_org(UUID) TO swasthsetu_app;

-- If Supabase 'authenticated' role exists, grant execute on read-only RLS helpers
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    GRANT EXECUTE ON FUNCTION app_current_auth_sub() TO authenticated;
    GRANT EXECUTE ON FUNCTION app_current_user_id() TO authenticated;
    GRANT EXECUTE ON FUNCTION app_is_active_user() TO authenticated;
    GRANT EXECUTE ON FUNCTION app_has_role(TEXT) TO authenticated;
    GRANT EXECUTE ON FUNCTION app_has_permission(TEXT) TO authenticated;
    GRANT EXECUTE ON FUNCTION app_can_access_organization(UUID) TO authenticated;
    GRANT EXECUTE ON FUNCTION app_can_access_phc(UUID) TO authenticated;
    GRANT EXECUTE ON FUNCTION app_can_access_village(UUID) TO authenticated;
    GRANT EXECUTE ON FUNCTION app_can_access_patient_clinical(UUID) TO authenticated;
    GRANT EXECUTE ON FUNCTION app_user_in_supervisor_org(UUID) TO authenticated;
  END IF;
END
$$;

INSERT INTO schema_migrations (version, description)
VALUES ('0009', 'Create least-privilege app role and safe SECURITY DEFINER authorization helpers')
ON CONFLICT (version) DO NOTHING;

COMMIT;
