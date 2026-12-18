-- =============================================================================
-- Migration: 0012_auth_password_verifier.sql
-- Purpose:   Hardened SECURITY DEFINER helper returning only password_hash for
--            an ACTIVE user by UUID during backend credential verification
--            under FORCE ROW LEVEL SECURITY.
-- =============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION auth_get_password_hash(p_user_id UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT u.password_hash
  FROM public.users u
  WHERE u.id = p_user_id
    AND u.status = 'ACTIVE'
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION auth_get_password_hash(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION auth_get_password_hash(UUID) TO swasthsetu_app;

INSERT INTO schema_migrations (version, description)
VALUES ('0012', 'Add hardened SECURITY DEFINER password hash lookup helper for backend auth')
ON CONFLICT (version) DO NOTHING;

COMMIT;
