-- =============================================================================
-- Migration: 0011_auth_lookup_and_audit_helpers.sql
-- Purpose:   Hardened SECURITY DEFINER helpers allowing pre-login active user
--            lookup and login_events auditing under FORCE ROW LEVEL SECURITY
--            without weakening users/login_events RLS policies.
-- =============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION auth_lookup_active_user(p_identifier TEXT)
RETURNS TABLE (
  id UUID,
  username VARCHAR(64),
  email VARCHAR(255),
  full_name VARCHAR(160),
  status account_status,
  roles TEXT[],
  phc_ids UUID[],
  village_ids UUID[],
  organization_id UUID
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    u.id,
    u.username,
    u.email,
    u.full_name,
    u.status,
    COALESCE(
      ARRAY(
        SELECT r.code::TEXT
        FROM public.user_role_assignments ura
        JOIN public.roles r ON r.id = ura.role_id
        WHERE ura.user_id = u.id AND ura.is_active = true
      ),
      ARRAY[]::TEXT[]
    ) AS roles,
    COALESCE(
      ARRAY(
        SELECT upa.phc_id
        FROM public.user_phc_assignments upa
        WHERE upa.user_id = u.id AND upa.is_active = true
      ),
      ARRAY[]::UUID[]
    ) AS phc_ids,
    COALESCE(
      ARRAY(
        SELECT uva.village_id
        FROM public.user_village_assignments uva
        WHERE uva.user_id = u.id AND uva.is_active = true
      ),
      ARRAY[]::UUID[]
    ) AS village_ids,
    (
      SELECT sp.organization_id
      FROM public.supervisor_profiles sp
      WHERE sp.user_id = u.id
      LIMIT 1
    ) AS organization_id
  FROM public.users u
  WHERE (LOWER(u.username) = LOWER(TRIM(p_identifier)) OR LOWER(u.email) = LOWER(TRIM(p_identifier)))
    AND u.status = 'ACTIVE'
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION auth_record_login_event(
  p_user_id UUID,
  p_outcome VARCHAR(32),
  p_client_surface VARCHAR(24),
  p_failure_reason_code VARCHAR(64),
  p_correlation_id VARCHAR(128)
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.login_events (
    user_id, outcome, client_surface, failure_reason_code, correlation_id
  )
  VALUES (
    p_user_id, p_outcome, p_client_surface, p_failure_reason_code, p_correlation_id
  );
END;
$$;

REVOKE ALL ON FUNCTION auth_lookup_active_user(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION auth_record_login_event(UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION auth_lookup_active_user(TEXT) TO swasthsetu_app;
GRANT EXECUTE ON FUNCTION auth_record_login_event(UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR) TO swasthsetu_app;

INSERT INTO schema_migrations (version, description)
VALUES ('0011', 'Add hardened SECURITY DEFINER pre-login lookup and login audit helpers')
ON CONFLICT (version) DO NOTHING;

COMMIT;
