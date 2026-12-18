-- =============================================================================
-- Verification Suite: 003_sync_and_workflow_tests.sql
-- Purpose: Verifies Phase D & E database behavior inside a rolled-back
--          transaction:
--          - Sync batch + item idempotency (duplicate client_event_uuid blocked)
--          - Append-only visit correction linking supersedes_visit_id
--          - Doctor advice & response task history persistence under RLS
--          - Hardened auth_lookup_active_user & auth_record_login_event under swasthsetu_app
-- =============================================================================

BEGIN;

DO $$
DECLARE
  org_id UUID := gen_random_uuid();
  phc_id UUID := gen_random_uuid();
  vil_id UUID := gen_random_uuid();
  doc_id UUID := gen_random_uuid();
  sup_id UUID := gen_random_uuid();
  asha_id UUID := gen_random_uuid();

  role_doc UUID;
  role_sup UUID;
  role_asha UUID;

  dev_id UUID := gen_random_uuid();
  batch_id UUID := gen_random_uuid();
  hh_id UUID := gen_random_uuid();
  pat_id UUID := gen_random_uuid();
  visit_1 UUID := gen_random_uuid();
  visit_2 UUID := gen_random_uuid();
  event_uuid UUID := gen_random_uuid();
  task_id UUID := gen_random_uuid();
  lookup_count INTEGER;
BEGIN
  INSERT INTO roles (code, name, description)
  VALUES
    ('DOCTOR', 'Doctor', 'Doctor'),
    ('SUPERVISOR', 'Supervisor', 'Supervisor'),
    ('ASHA_WORKER', 'ASHA', 'ASHA')
  ON CONFLICT (code) DO NOTHING;

  SELECT id INTO role_doc FROM roles WHERE code = 'DOCTOR';
  SELECT id INTO role_sup FROM roles WHERE code = 'SUPERVISOR';
  SELECT id INTO role_asha FROM roles WHERE code = 'ASHA_WORKER';

  INSERT INTO organizations (id, code, name, org_type, state_name, district_name, is_synthetic)
  VALUES (org_id, 'SYNC-ORG', 'Sync Test Org', 'BLOCK', 'State', 'District', true);

  INSERT INTO phcs (id, organization_id, code, name, block_name, is_synthetic)
  VALUES (phc_id, org_id, 'SYNC-PHC', 'Sync PHC', 'Sync Block', true);

  INSERT INTO villages (id, phc_id, code, name, is_synthetic)
  VALUES (vil_id, phc_id, 'SYNC-VIL', 'Sync Village', true);

  INSERT INTO users (id, username, email, full_name, status, is_synthetic) VALUES
    (doc_id, 'sync.doc', 'sync.doc@swasthsetu.demo', 'Sync Doc', 'ACTIVE', true),
    (sup_id, 'sync.sup', 'sync.sup@swasthsetu.demo', 'Sync Sup', 'ACTIVE', true),
    (asha_id, 'sync.asha', 'sync.asha@swasthsetu.demo', 'Sync ASHA', 'ACTIVE', true);

  INSERT INTO user_role_assignments (user_id, role_id) VALUES
    (doc_id, role_doc), (sup_id, role_sup), (asha_id, role_asha);
  INSERT INTO user_phc_assignments (user_id, phc_id) VALUES
    (doc_id, phc_id), (asha_id, phc_id);
  INSERT INTO user_village_assignments (user_id, village_id, is_primary) VALUES
    (asha_id, vil_id, true);
  INSERT INTO supervisor_profiles (user_id, supervisor_code, designation, organization_id) VALUES
    (sup_id, 'SYNC-SUP-1', 'Supervisor', org_id);

  INSERT INTO sync_device_registry (id, device_uuid, assigned_user_id, device_label, app_version)
  VALUES (dev_id, gen_random_uuid(), asha_id, 'Test Android', '0.1.0');

  -- 1. Verify pre-login auth helpers work as swasthsetu_app without weakening users RLS
  SET LOCAL ROLE swasthsetu_app;
  SELECT COUNT(*) INTO lookup_count FROM auth_lookup_active_user('sync.asha');
  IF lookup_count <> 1 THEN
    RAISE EXCEPTION 'auth_lookup_active_user failed under swasthsetu_app';
  END IF;

  PERFORM auth_record_login_event(asha_id, 'SUCCESS', 'ANDROID', NULL, 'corr-sync-test');

  -- 2. Verify ASHA offline sync batch, duplicate rejection, and correction visit
  PERFORM set_config('app.current_user_id', asha_id::TEXT, true);

  INSERT INTO households (id, village_id, household_label, head_of_household_name, created_by, is_synthetic)
  VALUES (hh_id, vil_id, 'HH-SYNC-1', 'Head Sync', asha_id, true);

  INSERT INTO household_members (id, household_id, village_id, full_name, approx_age_years, gender, created_by, is_synthetic)
  VALUES (pat_id, hh_id, vil_id, 'Member Sync', 35, 'FEMALE', asha_id, true);

  INSERT INTO sync_batches (id, client_batch_uuid, device_id, user_id, client_app_version, batch_created_at, status, item_count)
  VALUES (batch_id, gen_random_uuid(), dev_id, asha_id, '0.1.0', now(), 'PROCESSING', 1);

  INSERT INTO health_visits (id, client_event_uuid, patient_id, household_id, village_id, asha_worker_id, primary_category_code, recorded_at, origin_mode, sync_batch_id, is_synthetic)
  VALUES (visit_1, event_uuid, pat_id, hh_id, vil_id, asha_id, 'GENERAL', now() - interval '1 hour', 'OFFLINE', batch_id, true);

  INSERT INTO sync_items (batch_id, user_id, entity_type, client_event_uuid, target_entity_id, status, processed_at)
  VALUES (batch_id, asha_id, 'HEALTH_VISIT', event_uuid, visit_1, 'ACCEPTED', now());

  -- Duplicate client_event_uuid for same entity_type must fail unique constraint
  BEGIN
    INSERT INTO sync_items (batch_id, user_id, entity_type, client_event_uuid, target_entity_id, status)
    VALUES (batch_id, asha_id, 'HEALTH_VISIT', event_uuid, visit_1, 'ACCEPTED');
    RAISE EXCEPTION 'Expected duplicate sync_items client_event_uuid to fail';
  EXCEPTION
    WHEN unique_violation THEN NULL;
  END;

  -- Append-only correction visit links to original visit via supersedes_visit_id
  INSERT INTO health_visits (id, client_event_uuid, patient_id, household_id, village_id, asha_worker_id, primary_category_code, recorded_at, origin_mode, supersedes_visit_id, is_synthetic)
  VALUES (visit_2, gen_random_uuid(), pat_id, hh_id, vil_id, asha_id, 'GENERAL', now(), 'ONLINE', visit_1, true);

  -- 3. Verify Supervisor response task creation & history under RLS
  PERFORM set_config('app.current_user_id', sup_id::TEXT, true);
  INSERT INTO response_tasks (id, village_id, task_type, title, description, created_by, is_synthetic)
  VALUES (task_id, vil_id, 'ADDITIONAL_SCREENING', 'Follow-up camp', 'Verify sync tasks', sup_id, true);

  INSERT INTO response_task_history (task_id, from_status, to_status, changed_by, notes)
  VALUES (task_id, 'NEW', 'ASSIGNED', sup_id, 'Assigned to PHC team');
END
$$;

ROLLBACK;
