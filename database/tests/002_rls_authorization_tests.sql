-- =============================================================================
-- Verification Suite: 002_rls_authorization_tests.sql
-- Purpose: Verifies Phase B Row Level Security across all 62 tables,
--          PHC/village/org isolation, Supervisor clinical privacy defaults,
--          deactivated-user fail-closed behavior, and anti-escalation guards.
-- Runs inside a rolled-back transaction so zero test rows persist.
-- =============================================================================

BEGIN;

-- 1. Verify RLS is ENABLED and FORCED on all 62 tables
DO $$
DECLARE
  unprotected_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO unprotected_count
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind = 'r'
    AND (NOT c.relrowsecurity OR NOT c.relforcerowsecurity);

  IF unprotected_count > 0 THEN
    RAISE EXCEPTION 'Found % public table(s) without ENABLE+FORCE ROW LEVEL SECURITY', unprotected_count;
  END IF;
END
$$;

-- 2. Seed isolated fixtures for Org A (PHC A / Village A) and Org B (PHC B / Village B)
DO $$
DECLARE
  org_a UUID := gen_random_uuid();
  org_b UUID := gen_random_uuid();
  phc_a UUID := gen_random_uuid();
  phc_b UUID := gen_random_uuid();
  vil_a UUID := gen_random_uuid();
  vil_b UUID := gen_random_uuid();

  role_doc UUID;
  role_sup UUID;
  role_asha UUID;
  role_admin UUID;

  doc_a UUID := gen_random_uuid();
  sup_a UUID := gen_random_uuid();
  asha_a UUID := gen_random_uuid();
  asha_inactive UUID := gen_random_uuid();
  asha_b UUID := gen_random_uuid();
  sup_b UUID := gen_random_uuid();

  hh_a UUID := gen_random_uuid();
  hh_b UUID := gen_random_uuid();
  pat_a UUID := gen_random_uuid();
  pat_b UUID := gen_random_uuid();
  visit_a UUID := gen_random_uuid();
  visit_b UUID := gen_random_uuid();
  ref_a UUID := gen_random_uuid();
  ref_b UUID := gen_random_uuid();
  task_a UUID := gen_random_uuid();
  task_b UUID := gen_random_uuid();

  cnt INTEGER;
  updated_rows INTEGER;
BEGIN
  -- Ensure base roles exist
  INSERT INTO roles (code, name, description)
  VALUES
    ('DOCTOR', 'Doctor', 'Doctor'),
    ('SUPERVISOR', 'Supervisor', 'Supervisor'),
    ('ASHA_WORKER', 'ASHA', 'ASHA'),
    ('SYSTEM_ADMIN', 'Admin', 'Admin')
  ON CONFLICT (code) DO NOTHING;

  SELECT id INTO role_doc FROM roles WHERE code = 'DOCTOR';
  SELECT id INTO role_sup FROM roles WHERE code = 'SUPERVISOR';
  SELECT id INTO role_asha FROM roles WHERE code = 'ASHA_WORKER';
  SELECT id INTO role_admin FROM roles WHERE code = 'SYSTEM_ADMIN';

  INSERT INTO organizations (id, code, name, org_type, state_name, district_name, is_synthetic) VALUES
    (org_a, 'RLS-ORG-A', 'Org A', 'BLOCK', 'StateA', 'DistA', true),
    (org_b, 'RLS-ORG-B', 'Org B', 'BLOCK', 'StateB', 'DistB', true);

  INSERT INTO phcs (id, organization_id, code, name, block_name, is_synthetic) VALUES
    (phc_a, org_a, 'RLS-PHC-A', 'PHC A', 'Block A', true),
    (phc_b, org_b, 'RLS-PHC-B', 'PHC B', 'Block B', true);

  INSERT INTO villages (id, phc_id, code, name, is_synthetic) VALUES
    (vil_a, phc_a, 'RLS-VIL-A', 'Village A', true),
    (vil_b, phc_b, 'RLS-VIL-B', 'Village B', true);

  INSERT INTO users (id, username, full_name, status, is_synthetic) VALUES
    (doc_a, 'rls.doc.a', 'Doctor A', 'ACTIVE', true),
    (sup_a, 'rls.sup.a', 'Supervisor A', 'ACTIVE', true),
    (asha_a, 'rls.asha.a', 'ASHA A', 'ACTIVE', true),
    (asha_inactive, 'rls.asha.off', 'ASHA Inactive', 'INACTIVE', true),
    (asha_b, 'rls.asha.b', 'ASHA B', 'ACTIVE', true),
    (sup_b, 'rls.sup.b', 'Supervisor B', 'ACTIVE', true);

  INSERT INTO user_role_assignments (user_id, role_id) VALUES
    (doc_a, role_doc),
    (sup_a, role_sup),
    (asha_a, role_asha),
    (asha_inactive, role_asha),
    (asha_b, role_asha),
    (sup_b, role_sup);

  INSERT INTO user_phc_assignments (user_id, phc_id) VALUES
    (doc_a, phc_a),
    (asha_a, phc_a),
    (asha_inactive, phc_a),
    (asha_b, phc_b);

  INSERT INTO user_village_assignments (user_id, village_id, is_primary) VALUES
    (asha_a, vil_a, true),
    (asha_inactive, vil_a, true),
    (asha_b, vil_b, true);

  INSERT INTO supervisor_profiles (user_id, supervisor_code, designation, organization_id) VALUES
    (sup_a, 'RLS-SUP-A', 'Supervisor A', org_a),
    (sup_b, 'RLS-SUP-B', 'Supervisor B', org_b);

  INSERT INTO households (id, village_id, household_label, head_of_household_name, created_by, is_synthetic) VALUES
    (hh_a, vil_a, 'HH-A', 'Head A', asha_a, true),
    (hh_b, vil_b, 'HH-B', 'Head B', asha_b, true);

  INSERT INTO household_members (id, household_id, village_id, full_name, approx_age_years, gender, created_by, is_synthetic) VALUES
    (pat_a, hh_a, vil_a, 'Patient A', 30, 'FEMALE', asha_a, true),
    (pat_b, hh_b, vil_b, 'Patient B', 40, 'MALE', asha_b, true);

  INSERT INTO health_visits (id, client_event_uuid, patient_id, household_id, village_id, asha_worker_id, primary_category_code, recorded_at, origin_mode, is_synthetic) VALUES
    (visit_a, gen_random_uuid(), pat_a, hh_a, vil_a, asha_a, 'GENERAL', now(), 'OFFLINE', true),
    (visit_b, gen_random_uuid(), pat_b, hh_b, vil_b, asha_b, 'GENERAL', now(), 'OFFLINE', true);

  INSERT INTO referrals (id, patient_id, visit_id, village_id, severity, referral_reasons, assigned_phc_id, created_by, status, is_synthetic) VALUES
    (ref_a, pat_a, visit_a, vil_a, 'WARNING', '["TEST"]'::jsonb, phc_a, asha_a, 'NEW', true),
    (ref_b, pat_b, visit_b, vil_b, 'CRITICAL', '["TEST"]'::jsonb, phc_b, asha_b, 'NEW', true);

  INSERT INTO response_tasks (id, village_id, task_type, title, description, created_by, is_synthetic) VALUES
    (task_a, vil_a, 'ADDITIONAL_SCREENING', 'Task A', 'Org A task', sup_a, true),
    (task_b, vil_b, 'ADDITIONAL_SCREENING', 'Task B', 'Org B task', sup_b, true);

  -- Switch to least-privilege application role (subject to RLS)
  SET LOCAL ROLE swasthsetu_app;

  -- Test A: Unauthenticated session sees 0 rows
  PERFORM set_config('app.current_user_id', '', true);
  SELECT COUNT(*) INTO cnt FROM household_members WHERE id IN (pat_a, pat_b);
  IF cnt <> 0 THEN RAISE EXCEPTION 'Unauthenticated user saw % patient rows', cnt; END IF;

  -- Test B: Doctor A sees PHC-A patient & referral, NOT PHC-B
  PERFORM set_config('app.current_user_id', doc_a::TEXT, true);
  SELECT COUNT(*) INTO cnt FROM household_members WHERE id = pat_a;
  IF cnt <> 1 THEN RAISE EXCEPTION 'Doctor A should see Patient A'; END IF;
  SELECT COUNT(*) INTO cnt FROM household_members WHERE id = pat_b;
  IF cnt <> 0 THEN RAISE EXCEPTION 'Doctor A leaked Patient B across PHC'; END IF;
  SELECT COUNT(*) INTO cnt FROM referrals WHERE id = ref_b;
  IF cnt <> 0 THEN RAISE EXCEPTION 'Doctor A leaked Referral B across PHC'; END IF;

  UPDATE referrals SET status = 'REVIEWED' WHERE id = ref_b;
  GET DIAGNOSTICS updated_rows = ROW_COUNT;
  IF updated_rows <> 0 THEN RAISE EXCEPTION 'Doctor A updated Referral B across PHC'; END IF;

  -- Test C: Supervisor A sees Org-A tasks, NOT Org-B tasks, and CANNOT read raw household_members
  PERFORM set_config('app.current_user_id', sup_a::TEXT, true);
  SELECT COUNT(*) INTO cnt FROM response_tasks WHERE id = task_a;
  IF cnt <> 1 THEN RAISE EXCEPTION 'Supervisor A should see Task A'; END IF;
  SELECT COUNT(*) INTO cnt FROM response_tasks WHERE id = task_b;
  IF cnt <> 0 THEN RAISE EXCEPTION 'Supervisor A leaked Task B across organization'; END IF;
  SELECT COUNT(*) INTO cnt FROM household_members WHERE id IN (pat_a, pat_b);
  IF cnt <> 0 THEN RAISE EXCEPTION 'Supervisor A should not read raw household_members directly'; END IF;

  -- Test D: ASHA A sees Village A only, blocked from inserting into Village B
  PERFORM set_config('app.current_user_id', asha_a::TEXT, true);
  SELECT COUNT(*) INTO cnt FROM household_members WHERE id = pat_a;
  IF cnt <> 1 THEN RAISE EXCEPTION 'ASHA A should see Patient A'; END IF;
  SELECT COUNT(*) INTO cnt FROM household_members WHERE id = pat_b;
  IF cnt <> 0 THEN RAISE EXCEPTION 'ASHA A leaked Patient B across village'; END IF;

  BEGIN
    INSERT INTO health_visits (client_event_uuid, patient_id, household_id, village_id, asha_worker_id, primary_category_code, recorded_at, origin_mode, is_synthetic)
    VALUES (gen_random_uuid(), pat_b, hh_b, vil_b, asha_a, 'GENERAL', now(), 'OFFLINE', true);
    RAISE EXCEPTION 'ASHA A should not be able to insert visit into Village B';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  -- Test E: ASHA A cannot self-escalate role or self-assign Village B
  BEGIN
    INSERT INTO user_role_assignments (user_id, role_id) VALUES (asha_a, role_admin);
    RAISE EXCEPTION 'ASHA A should not be able to self-grant SYSTEM_ADMIN';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO user_village_assignments (user_id, village_id) VALUES (asha_a, vil_b);
    RAISE EXCEPTION 'ASHA A should not be able to self-assign Village B';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  -- Test F: Deactivated user fails closed completely
  PERFORM set_config('app.current_user_id', asha_inactive::TEXT, true);
  SELECT COUNT(*) INTO cnt FROM household_members WHERE id = pat_a;
  IF cnt <> 0 THEN RAISE EXCEPTION 'Deactivated user still saw % patient rows', cnt; END IF;

  BEGIN
    INSERT INTO health_visits (client_event_uuid, patient_id, household_id, village_id, asha_worker_id, primary_category_code, recorded_at, origin_mode, is_synthetic)
    VALUES (gen_random_uuid(), pat_a, hh_a, vil_a, asha_inactive, 'GENERAL', now(), 'OFFLINE', true);
    RAISE EXCEPTION 'Deactivated user should not be able to insert visit';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  -- Test G: Supabase JWT claim sub mapping works when app.current_user_id is unset
  PERFORM set_config('app.current_user_id', '', true);
  RESET ROLE;
  UPDATE users SET auth_user_id = '99999999-9999-4999-8999-999999999101'::UUID WHERE id = doc_a;
  SET LOCAL ROLE swasthsetu_app;
  PERFORM set_config('request.jwt.claim.sub', '99999999-9999-4999-8999-999999999101', true);
  SELECT COUNT(*) INTO cnt FROM household_members WHERE id = pat_a;
  IF cnt <> 1 THEN RAISE EXCEPTION 'JWT sub mapping failed for Doctor A'; END IF;
  SELECT COUNT(*) INTO cnt FROM household_members WHERE id = pat_b;
  IF cnt <> 0 THEN RAISE EXCEPTION 'JWT sub mapping leaked Patient B to Doctor A'; END IF;
END
$$;

ROLLBACK;
