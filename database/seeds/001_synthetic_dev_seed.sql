-- =============================================================================
-- Seed:    001_synthetic_dev_seed.sql
-- Purpose: Deterministic, 100% synthetic development seed for SwasthSetu.
--          NEVER run this against production databases.
--          Contains NO real patient data and NO invented clinical thresholds.
-- =============================================================================

BEGIN;

-- 1. Organization, PHC, and Villages (Synthetic)
INSERT INTO organizations (id, code, name, org_type, state_name, district_name, is_synthetic)
VALUES (
  '00000000-0000-4000-9000-000000000001',
  'ORG-DEV-BLOCK-01',
  'Chandrapur Demo Health Block (Synthetic)',
  'BLOCK',
  'Maharashtra',
  'Chandrapur (Demo)',
  true
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO phcs (id, organization_id, code, name, block_name, contact_phone, emergency_contact_info, is_synthetic)
VALUES (
  '00000000-0000-4000-9000-000000000010',
  '00000000-0000-4000-9000-000000000001',
  'PHC-DEMO-NORTH',
  'PHC Chandrapur North (Synthetic)',
  'Chandrapur Demo Block',
  '0000-000-0100',
  'Configured emergency contact placeholder (Synthetic)',
  true
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO villages (id, phc_id, code, name, gram_panchayat, estimated_population, estimated_households, is_synthetic)
VALUES
  (
    '00000000-0000-4000-9000-000000000020',
    '00000000-0000-4000-9000-000000000010',
    'VIL-DEMO-01',
    'Devpur Demo Village',
    'Devpur GP (Synthetic)',
    1200,
    260,
    true
  ),
  (
    '00000000-0000-4000-9000-000000000021',
    '00000000-0000-4000-9000-000000000010',
    'VIL-DEMO-02',
    'Suryapur Demo Village',
    'Suryapur GP (Synthetic)',
    950,
    210,
    true
  )
ON CONFLICT (id) DO NOTHING;

-- 2. Roles & Permissions
INSERT INTO roles (id, code, name, description)
VALUES
  ('00000000-0000-4000-9000-000000000100', 'DOCTOR', 'PHC Doctor / Medical Officer', 'Clinical screening triage, patient review, referrals, and advice'),
  ('00000000-0000-4000-9000-000000000101', 'SUPERVISOR', 'Block / ANM Supervisor', 'Village monitoring, ASHA sync tracking, assignments, and operations'),
  ('00000000-0000-4000-9000-000000000102', 'ASHA_WORKER', 'ASHA Field Worker', 'Offline household screening, risk alerts, and follow-ups'),
  ('00000000-0000-4000-9000-000000000103', 'SYSTEM_ADMIN', 'System Administrator', 'Infrastructure and configuration administration')
ON CONFLICT (code) DO NOTHING;

INSERT INTO permissions (id, code, resource, action, description)
VALUES
  ('00000000-0000-4000-9000-000000000200', 'doctor:triage:read', 'triage', 'read', 'View assigned PHC clinical triage queue'),
  ('00000000-0000-4000-9000-000000000201', 'doctor:referral:write', 'referral', 'write', 'Review and update referral statuses'),
  ('00000000-0000-4000-9000-000000000202', 'supervisor:village:read', 'village', 'read', 'View aggregate village operational status'),
  ('00000000-0000-4000-9000-000000000203', 'supervisor:assignment:write', 'assignment', 'write', 'Assign doctors to villages or medical camps'),
  ('00000000-0000-4000-9000-000000000204', 'asha:sync:write', 'sync', 'write', 'Submit offline screening batches for assigned villages')
ON CONFLICT (code) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
VALUES
  ('00000000-0000-4000-9000-000000000100', '00000000-0000-4000-9000-000000000200'),
  ('00000000-0000-4000-9000-000000000100', '00000000-0000-4000-9000-000000000201'),
  ('00000000-0000-4000-9000-000000000101', '00000000-0000-4000-9000-000000000202'),
  ('00000000-0000-4000-9000-000000000101', '00000000-0000-4000-9000-000000000203'),
  ('00000000-0000-4000-9000-000000000102', '00000000-0000-4000-9000-000000000204')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- 3. Synthetic Users & Profiles (No real credentials)
INSERT INTO users (id, username, email, full_name, status, is_synthetic)
VALUES
  ('00000000-0000-4000-8000-000000000101', 'dr.meera', 'doctor@swasthsetu.demo', 'Dr. Meera Kulkarni (Synthetic)', 'ACTIVE', true),
  ('00000000-0000-4000-8000-000000000201', 'sup.rajesh', 'supervisor@swasthsetu.demo', 'Rajesh Deshmukh (Synthetic)', 'ACTIVE', true),
  ('00000000-0000-4000-8000-000000000301', 'asha.kavita', 'asha.kavita@swasthsetu.demo', 'Kavita Demo Worker (Synthetic)', 'ACTIVE', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO user_role_assignments (user_id, role_id, is_active)
VALUES
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-9000-000000000100', true),
  ('00000000-0000-4000-8000-000000000201', '00000000-0000-4000-9000-000000000101', true),
  ('00000000-0000-4000-8000-000000000301', '00000000-0000-4000-9000-000000000102', true)
ON CONFLICT (user_id, role_id) DO NOTHING;

INSERT INTO user_phc_assignments (user_id, phc_id, is_active)
VALUES
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-9000-000000000010', true),
  ('00000000-0000-4000-8000-000000000301', '00000000-0000-4000-9000-000000000010', true)
ON CONFLICT (user_id, phc_id) DO NOTHING;

INSERT INTO user_village_assignments (user_id, village_id, is_primary, is_active)
VALUES
  ('00000000-0000-4000-8000-000000000301', '00000000-0000-4000-9000-000000000020', true, true)
ON CONFLICT (user_id, village_id) DO NOTHING;

INSERT INTO doctor_profiles (user_id, medical_registration_code, designation, primary_phc_id)
VALUES (
  '00000000-0000-4000-8000-000000000101',
  'DEMO-REG-001',
  'PHC Medical Officer',
  '00000000-0000-4000-9000-000000000010'
)
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO supervisor_profiles (user_id, supervisor_code, designation, organization_id)
VALUES (
  '00000000-0000-4000-8000-000000000201',
  'SUP-DEMO-01',
  'Block / ANM Supervisor',
  '00000000-0000-4000-9000-000000000001'
)
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO asha_worker_profiles (user_id, worker_code, primary_phc_id, preferred_language)
VALUES (
  '00000000-0000-4000-8000-000000000301',
  'ASHA-DEMO-01',
  '00000000-0000-4000-9000-000000000010',
  'hi'
)
ON CONFLICT (user_id) DO NOTHING;

-- 4. Screening Categories & Synthetic Placeholder Risk Rule Set (No invented medical thresholds)
INSERT INTO patient_categories (id, code, display_name, description)
VALUES
  ('00000000-0000-4000-9000-000000000300', 'PREGNANT', 'Pregnant Woman', 'Antenatal screening category'),
  ('00000000-0000-4000-9000-000000000301', 'CHILD_UNDER_5', 'Child Under 5', 'Early childhood growth and symptom screening'),
  ('00000000-0000-4000-9000-000000000302', 'ELDERLY', 'Elderly', 'Senior citizen chronic and mobility screening'),
  ('00000000-0000-4000-9000-000000000303', 'CHRONIC_BP', 'Chronic BP Monitoring', 'Longitudinal blood pressure follow-up'),
  ('00000000-0000-4000-9000-000000000304', 'GENERAL', 'General Screening', 'Standard adult household screening')
ON CONFLICT (code) DO NOTHING;

INSERT INTO risk_rule_sets (id, version, name, description, clinical_reviewer, rules_checksum, rule_config, is_active, is_synthetic)
VALUES (
  '00000000-0000-4000-9000-000000000400',
  'placeholder-dev-v0',
  'Development Schema Placeholder Rule Set',
  'Synthetic placeholder only; awaits clinically approved rule definitions before production use.',
  'PENDING_CLINICAL_APPROVAL',
  'sha256-synthetic-placeholder-v0',
  '{"_synthetic_placeholder": true, "note": "No clinical thresholds defined in seed"}'::jsonb,
  true,
  true
)
ON CONFLICT (version) DO NOTHING;

-- 5. Synthetic Household, Member, Sync Batch, Health Visit, Risk Evaluation & Referral
INSERT INTO households (id, village_id, client_generated_uuid, household_label, head_of_household_name, created_by, is_synthetic)
VALUES (
  '00000000-0000-4000-9000-000000000500',
  '00000000-0000-4000-9000-000000000020',
  '11111111-1111-4111-8111-111111111500',
  'HH-DEMO-001',
  'Demo Household Head A (Synthetic)',
  '00000000-0000-4000-8000-000000000301',
  true
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO household_members (id, household_id, village_id, client_generated_uuid, full_name, approx_age_years, gender, relation_to_head, created_by, is_synthetic)
VALUES (
  '00000000-0000-4000-9000-000000000510',
  '00000000-0000-4000-9000-000000000500',
  '00000000-0000-4000-9000-000000000020',
  '11111111-1111-4111-8111-111111111510',
  'Demo Member Alpha (Synthetic)',
  28,
  'FEMALE',
  'Spouse',
  '00000000-0000-4000-8000-000000000301',
  true
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sync_device_registry (id, device_uuid, assigned_user_id, device_label, app_version, is_active, last_seen_at)
VALUES (
  '00000000-0000-4000-9000-000000000600',
  '22222222-2222-4222-8222-222222222600',
  '00000000-0000-4000-8000-000000000301',
  'Synthetic Android Field Device',
  '0.1.0-dev',
  true,
  now()
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sync_batches (id, client_batch_uuid, device_id, user_id, client_app_version, batch_created_at, status, item_count, accepted_count, rejected_count)
VALUES (
  '00000000-0000-4000-9000-000000000610',
  '33333333-3333-4333-8333-333333333610',
  '00000000-0000-4000-9000-000000000600',
  '00000000-0000-4000-8000-000000000301',
  '0.1.0-dev',
  now() - interval '1 hour',
  'COMPLETED',
  1,
  1,
  0
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO health_visits (id, client_event_uuid, patient_id, household_id, village_id, asha_worker_id, primary_category_code, recorded_at, origin_mode, sync_batch_id, is_synthetic)
VALUES (
  '00000000-0000-4000-9000-000000000700',
  '44444444-4444-4444-8444-444444444700',
  '00000000-0000-4000-9000-000000000510',
  '00000000-0000-4000-9000-000000000500',
  '00000000-0000-4000-9000-000000000020',
  '00000000-0000-4000-8000-000000000301',
  'PREGNANT',
  now() - interval '2 hours',
  'OFFLINE',
  '00000000-0000-4000-9000-000000000610',
  true
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sync_items (id, batch_id, user_id, entity_type, client_event_uuid, target_entity_id, status, processed_at)
VALUES (
  '00000000-0000-4000-9000-000000000620',
  '00000000-0000-4000-9000-000000000610',
  '00000000-0000-4000-8000-000000000301',
  'HEALTH_VISIT',
  '44444444-4444-4444-8444-444444444700',
  '00000000-0000-4000-9000-000000000700',
  'ACCEPTED',
  now() - interval '1 hour'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO risk_evaluations (id, visit_id, patient_id, village_id, rule_set_id, rule_version, risk_category, evaluation_source, evaluated_at, review_status)
VALUES (
  '00000000-0000-4000-9000-000000000710',
  '00000000-0000-4000-9000-000000000700',
  '00000000-0000-4000-9000-000000000510',
  '00000000-0000-4000-9000-000000000020',
  '00000000-0000-4000-9000-000000000400',
  'placeholder-dev-v0',
  'WARNING',
  'LOCAL_DEVICE',
  now() - interval '2 hours',
  'UNREVIEWED'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO risk_evaluation_reasons (id, risk_evaluation_id, reason_code, reason_text)
VALUES (
  '00000000-0000-4000-9000-000000000711',
  '00000000-0000-4000-9000-000000000710',
  'SYNTHETIC_PLACEHOLDER_FLAG',
  'Synthetic seed evaluation placeholder (awaiting clinically approved rule thresholds).'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO referrals (id, patient_id, visit_id, village_id, risk_evaluation_id, severity, referral_reasons, assigned_phc_id, assigned_doctor_id, created_by, status, is_synthetic)
VALUES (
  '00000000-0000-4000-9000-000000000800',
  '00000000-0000-4000-9000-000000000510',
  '00000000-0000-4000-9000-000000000700',
  '00000000-0000-4000-9000-000000000020',
  '00000000-0000-4000-9000-000000000710',
  'WARNING',
  '["SYNTHETIC_PLACEHOLDER_FLAG"]'::jsonb,
  '00000000-0000-4000-9000-000000000010',
  '00000000-0000-4000-8000-000000000101',
  '00000000-0000-4000-8000-000000000301',
  'NEW',
  true
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO audit_events (id, actor_user_id, actor_role, action, entity_type, entity_id, reason, safe_metadata)
VALUES (
  '00000000-0000-4000-9000-000000000900',
  '00000000-0000-4000-8000-000000000201',
  'SUPERVISOR',
  'DEV_SEED_INITIALIZED',
  'SYSTEM',
  NULL,
  'Deterministic synthetic development seed loaded',
  '{"is_synthetic": true}'::jsonb
)
ON CONFLICT (id) DO NOTHING;

COMMIT;
