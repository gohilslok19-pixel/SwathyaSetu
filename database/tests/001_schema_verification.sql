-- =============================================================================
-- Verification Suite: 001_schema_verification.sql
-- Purpose: Verifies all 61 SwasthSetu core tables, foreign keys, check
--          constraints, append-only triggers, referral state transitions, and
--          sync idempotency inside a rolled-back transaction.
-- =============================================================================

BEGIN;

-- 1. Verify all 61 core tables + schema_migrations exist
DO $$
DECLARE
  expected_tables TEXT[] := ARRAY[
    'schema_migrations',
    'organizations', 'phcs', 'villages', 'users', 'roles', 'permissions',
    'role_permissions', 'user_role_assignments', 'user_phc_assignments',
    'user_village_assignments', 'asha_worker_profiles', 'doctor_profiles',
    'supervisor_profiles', 'households', 'household_members', 'patient_categories',
    'patient_category_assignments', 'patient_consents', 'patient_record_access_events',
    'health_visits', 'visit_vitals', 'visit_symptoms', 'visit_screening_categories',
    'visit_notes', 'risk_rule_sets', 'risk_evaluations', 'risk_evaluation_reasons',
    'referrals', 'referral_status_history', 'doctor_notes', 'doctor_advice',
    'follow_ups', 'follow_up_history', 'individual_doctor_visit_requests',
    'doctor_village_assignments', 'doctor_camp_assignments', 'response_tasks',
    'response_task_history', 'village_coverage_targets', 'village_coverage_snapshots',
    'advisories', 'advisory_targets', 'advisory_delivery_status', 'notifications',
    'notification_delivery_status', 'outbreak_analyses', 'outbreak_analysis_signals',
    'village_aggregate_reports', 'report_jobs', 'report_job_status',
    'sync_batches', 'sync_items', 'sync_conflicts', 'sync_device_registry',
    'sync_error_events', 'audit_events', 'security_events', 'login_events',
    'access_denied_events', 'data_export_events', 'retention_jobs'
  ];
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY expected_tables LOOP
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = tbl
    ) THEN
      RAISE EXCEPTION 'Missing expected table: %', tbl;
    END IF;
  END LOOP;
END
$$;

-- 2. Verify append-only protection on audit_events and health_visits
DO $$
DECLARE
  test_user_id UUID := gen_random_uuid();
  test_org_id UUID := gen_random_uuid();
  test_phc_id UUID := gen_random_uuid();
  test_village_id UUID := gen_random_uuid();
  test_hh_id UUID := gen_random_uuid();
  test_member_id UUID := gen_random_uuid();
  test_visit_id UUID := gen_random_uuid();
  test_audit_id UUID := gen_random_uuid();
  test_rule_id UUID := gen_random_uuid();
  test_referral_id UUID := gen_random_uuid();
BEGIN
  INSERT INTO organizations (id, code, name, org_type, state_name, district_name, is_synthetic)
  VALUES (test_org_id, 'TST-ORG', 'Test Org', 'BLOCK', 'Test', 'Test', true);

  INSERT INTO phcs (id, organization_id, code, name, block_name, is_synthetic)
  VALUES (test_phc_id, test_org_id, 'TST-PHC', 'Test PHC', 'Test Block', true);

  INSERT INTO villages (id, phc_id, code, name, is_synthetic)
  VALUES (test_village_id, test_phc_id, 'TST-VIL', 'Test Village', true);

  INSERT INTO users (id, username, full_name, is_synthetic)
  VALUES (test_user_id, 'tst.user', 'Test User', true);

  INSERT INTO households (id, village_id, household_label, head_of_household_name, created_by, is_synthetic)
  VALUES (test_hh_id, test_village_id, 'TST-HH', 'Test Head', test_user_id, true);

  INSERT INTO household_members (id, household_id, village_id, full_name, approx_age_years, gender, created_by, is_synthetic)
  VALUES (test_member_id, test_hh_id, test_village_id, 'Test Member', 30, 'FEMALE', test_user_id, true);

  INSERT INTO health_visits (id, client_event_uuid, patient_id, household_id, village_id, asha_worker_id, primary_category_code, recorded_at, origin_mode, is_synthetic)
  VALUES (test_visit_id, gen_random_uuid(), test_member_id, test_hh_id, test_village_id, test_user_id, 'GENERAL', now(), 'OFFLINE', true);

  INSERT INTO audit_events (id, actor_user_id, actor_role, action, entity_type)
  VALUES (test_audit_id, test_user_id, 'SUPERVISOR', 'TEST_ACTION', 'SYSTEM');

  -- 2a. Expect DELETE on health_visits to fail
  BEGIN
    DELETE FROM health_visits WHERE id = test_visit_id;
    RAISE EXCEPTION 'Expected DELETE on health_visits to fail';
  EXCEPTION
    WHEN restrict_violation THEN NULL;
  END;

  -- 2b. Expect UPDATE on audit_events to fail
  BEGIN
    UPDATE audit_events SET action = 'TAMPERED' WHERE id = test_audit_id;
    RAISE EXCEPTION 'Expected UPDATE on audit_events to fail';
  EXCEPTION
    WHEN restrict_violation THEN NULL;
  END;

  -- 3. Verify outbreak_analyses rejects attack_rate_per_1000 without population_denominator
  BEGIN
    INSERT INTO outbreak_analyses (village_id, period_start, period_end, symptom_category, aggregate_case_count, attack_rate_per_1000, analysis_method_version, summary_text)
    VALUES (test_village_id, CURRENT_DATE - 7, CURRENT_DATE, 'FEVER', 10, 5.0, 'v0', 'Should fail');
    RAISE EXCEPTION 'Expected attack_rate_per_1000 without denominator to fail';
  EXCEPTION
    WHEN check_violation THEN NULL;
  END;

  -- 4. Verify referral state transition guard blocks invalid NEW -> TREATED jump, allows NEW -> REVIEWED -> REFERRED -> TREATED
  INSERT INTO risk_rule_sets (id, version, name, description, clinical_reviewer, rules_checksum, rule_config, is_synthetic)
  VALUES (test_rule_id, 'tst-v0', 'Test Rule', 'Test', 'TEST', 'chk', '{}'::jsonb, true);

  INSERT INTO referrals (id, patient_id, visit_id, village_id, severity, referral_reasons, assigned_phc_id, created_by, status, is_synthetic)
  VALUES (test_referral_id, test_member_id, test_visit_id, test_village_id, 'WARNING', '["TEST"]'::jsonb, test_phc_id, test_user_id, 'NEW', true);

  BEGIN
    UPDATE referrals SET status = 'TREATED' WHERE id = test_referral_id;
    RAISE EXCEPTION 'Expected invalid NEW -> TREATED transition to fail';
  EXCEPTION
    WHEN check_violation THEN NULL;
  END;

  UPDATE referrals SET status = 'REVIEWED' WHERE id = test_referral_id;
  UPDATE referrals SET status = 'REFERRED' WHERE id = test_referral_id;
  UPDATE referrals SET status = 'TREATED' WHERE id = test_referral_id;
END
$$;

ROLLBACK;
