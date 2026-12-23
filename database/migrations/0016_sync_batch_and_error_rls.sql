-- =============================================================================
-- Migration: 0016_sync_batch_and_error_rls.sql
-- Purpose:   Allow authenticated ASHA workers (owning the batch) and SYSTEM_ADMIN
--            to finalize sync_batches status/counts and append sync_error_events
--            while keeping strict user ownership enforcement under RLS.
-- =============================================================================

BEGIN;

DROP POLICY IF EXISTS p_sync_batches_update ON sync_batches;
CREATE POLICY p_sync_batches_update ON sync_batches
  FOR UPDATE USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('ASHA_WORKER') AND user_id = app_current_user_id())
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('ASHA_WORKER') AND user_id = app_current_user_id())
  );

DROP POLICY IF EXISTS p_sync_errors_insert ON sync_error_events;
CREATE POLICY p_sync_errors_insert ON sync_error_events
  FOR INSERT WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (
      app_has_role('ASHA_WORKER')
      AND (user_id IS NULL OR user_id = app_current_user_id())
    )
  );

INSERT INTO schema_migrations (version, description)
VALUES ('0016', 'Add missing RLS UPDATE policy on sync_batches and INSERT policy on sync_error_events')
ON CONFLICT (version) DO NOTHING;

COMMIT;
