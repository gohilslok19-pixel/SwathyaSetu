-- =============================================================================
-- Migration: 0013_grant_app_role_to_db_owner.sql
-- Purpose:   Allows managed non-superuser PostgreSQL connection roles (such as
--            Supabase's `postgres` role under PostgreSQL 16+) to switch into
--            the least-privilege `swasthsetu_app` role via `SET LOCAL ROLE`.
-- =============================================================================

BEGIN;

DO $$
BEGIN
  IF CURRENT_USER <> 'swasthsetu_app' THEN
    EXECUTE format('GRANT swasthsetu_app TO %I', CURRENT_USER);
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'postgres')
     AND CURRENT_USER <> 'postgres' THEN
    GRANT swasthsetu_app TO postgres;
  END IF;
EXCEPTION
  WHEN insufficient_privilege THEN
    RAISE NOTICE 'Skipping GRANT swasthsetu_app: insufficient privilege for %', CURRENT_USER;
END
$$;

INSERT INTO schema_migrations (version, description)
VALUES ('0013', 'Allow managed database owner role to SET LOCAL ROLE swasthsetu_app')
ON CONFLICT (version) DO NOTHING;

COMMIT;
