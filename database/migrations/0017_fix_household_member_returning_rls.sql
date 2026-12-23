-- =============================================================================
-- Migration: 0017_fix_household_member_returning_rls.sql
-- Purpose:   Fix p_household_members_select so INSERT ... RETURNING id works
--            under PostgreSQL RLS without querying the in-flight inserted row
--            via app_can_access_patient_clinical(id). Preserves strict
--            role + village/PHC clinical isolation (SYSTEM_ADMIN, DOCTOR, ASHA_WORKER only).
-- =============================================================================

BEGIN;

DROP POLICY IF EXISTS p_household_members_select ON household_members;
CREATE POLICY p_household_members_select ON household_members
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR (
      (app_has_role('ASHA_WORKER') OR app_has_role('DOCTOR'))
      AND app_can_access_village(village_id)
    )
  );

INSERT INTO schema_migrations (version, description)
VALUES ('0017', 'Fix household_members SELECT RLS policy for INSERT RETURNING compatibility')
ON CONFLICT (version) DO NOTHING;

COMMIT;
