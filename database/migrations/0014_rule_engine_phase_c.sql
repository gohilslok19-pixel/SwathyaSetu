-- =============================================================================
-- Migration: 0014_rule_engine_phase_c.sql
-- Purpose:   Rule-engine Phase C persistence support:
--            - Patient age uncertainty, height_cm, and pregnancy/postpartum fields
--            - Visit vitals HEIGHT measurement support & repeat-reading linkage
--            - Table 63: visit_activity_contexts
--            - Table 64: clinical_rule_versions
--            - Table 65: clinical_rules
--            - Table 66: clinical_approvals
--            - Extended risk_evaluations (4-tier screening_risk_level & evidence)
--            - Strict ENABLE + FORCE RLS and swasthsetu_app least-privilege grants
-- =============================================================================

BEGIN;

-- 1. Extend household_members with age uncertainty & maternal screening metadata
ALTER TABLE household_members
  ADD COLUMN IF NOT EXISTS height_cm NUMERIC(5, 2) CHECK (height_cm IS NULL OR (height_cm >= 25 AND height_cm <= 250)),
  ADD COLUMN IF NOT EXISTS age_estimated BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS age_uncertainty_days INTEGER CHECK (age_uncertainty_days IS NULL OR age_uncertainty_days >= 0),
  ADD COLUMN IF NOT EXISTS pregnancy_status VARCHAR(16) NOT NULL DEFAULT 'NONE' CHECK (
    pregnancy_status IN ('NONE', 'PREGNANT', 'POSTPARTUM')
  ),
  ADD COLUMN IF NOT EXISTS gestation_weeks SMALLINT CHECK (gestation_weeks IS NULL OR (gestation_weeks >= 0 AND gestation_weeks <= 45)),
  ADD COLUMN IF NOT EXISTS postpartum_until DATE;

-- 2. Extend visit_vitals for HEIGHT measurement and original/repeat preservation
DO $$
DECLARE
  con_name TEXT;
BEGIN
  SELECT c.conname INTO con_name
  FROM pg_constraint c
  JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
  WHERE c.conrelid = 'visit_vitals'::regclass
    AND c.contype = 'c'
    AND a.attname = 'measurement_type'
  LIMIT 1;

  IF con_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE visit_vitals DROP CONSTRAINT %I', con_name);
  END IF;
END
$$;

ALTER TABLE visit_vitals
  ADD CONSTRAINT chk_visit_vitals_measurement_type CHECK (
    measurement_type IN (
      'BP_SYSTOLIC',
      'BP_DIASTOLIC',
      'TEMPERATURE',
      'BLOOD_SUGAR',
      'SPO2',
      'WEIGHT',
      'HEIGHT',
      'PULSE_RATE',
      'RESPIRATORY_RATE',
      'MUAC'
    )
  ),
  ADD COLUMN IF NOT EXISTS is_repeat_measurement BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS supersedes_vital_id UUID REFERENCES visit_vitals(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS measurement_context JSONB NOT NULL DEFAULT '{}'::JSONB;

-- 3. Table 63: Activity & heat context captured per screening visit
CREATE TABLE IF NOT EXISTS visit_activity_contexts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID NOT NULL UNIQUE REFERENCES health_visits(id) ON DELETE RESTRICT,
  patient_id UUID NOT NULL REFERENCES household_members(id) ON DELETE RESTRICT,
  village_id UUID NOT NULL REFERENCES villages(id) ON DELETE RESTRICT,
  recent_activity VARCHAR(32) NOT NULL CHECK (
    recent_activity IN (
      'RESTING',
      'WALKING',
      'FAST_WALKING',
      'FARM_WORK',
      'HEAVY_LIFTING',
      'EXERCISE',
      'OTHER'
    )
  ),
  recent_heat_exposure VARCHAR(24) NOT NULL CHECK (
    recent_heat_exposure IN ('NONE', 'MILD', 'PROLONGED', 'EXTREME')
  ),
  minutes_since_activity INTEGER CHECK (
    minutes_since_activity IS NULL OR (minutes_since_activity >= 0 AND minutes_since_activity <= 1440)
  ),
  resting_before_measurement BOOLEAN NOT NULL,
  symptoms_during_activity TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  measurement_quality VARCHAR(32) NOT NULL CHECK (
    measurement_quality IN ('GOOD', 'QUESTIONABLE', 'POOR', 'UNABLE_TO_MEASURE')
  ),
  repeat_measurement_available BOOLEAN NOT NULL DEFAULT false,
  repeat_measurement_time TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Tables 64–66: Versioned clinical rule governance
CREATE TABLE IF NOT EXISTS clinical_rule_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_set_id UUID NOT NULL REFERENCES risk_rule_sets(id) ON DELETE RESTRICT,
  rule_version VARCHAR(48) NOT NULL UNIQUE,
  guideline_version VARCHAR(160) NOT NULL,
  status VARCHAR(24) NOT NULL CHECK (
    status IN ('DRAFT', 'PENDING_REVIEW', 'APPROVED', 'ACTIVE', 'DEPRECATED', 'DISABLED')
  ),
  threshold_review_status VARCHAR(32) NOT NULL CHECK (
    threshold_review_status IN ('REFERENCE_ONLY', 'NEEDS_CLINICAL_REVIEW', 'APPROVED', 'ACTIVE')
  ),
  checksum_sha256 VARCHAR(128) NOT NULL,
  clinical_reviewer VARCHAR(160),
  approval_date TIMESTAMPTZ,
  effective_from TIMESTAMPTZ,
  effective_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS clinical_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_version_id UUID NOT NULL REFERENCES clinical_rule_versions(id) ON DELETE RESTRICT,
  rule_id VARCHAR(80) NOT NULL,
  rule_name VARCHAR(180) NOT NULL,
  parameter VARCHAR(64) NOT NULL,
  age_group VARCHAR(32) NOT NULL,
  age_groups TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  age_min INTEGER,
  age_max INTEGER,
  age_unit VARCHAR(16) CHECK (age_unit IS NULL OR age_unit IN ('DAYS', 'MONTHS', 'YEARS')),
  pregnancy_applicability VARCHAR(32) NOT NULL CHECK (
    pregnancy_applicability IN (
      'ALL',
      'PREGNANT_ONLY',
      'POSTPARTUM_ONLY',
      'PREGNANT_OR_POSTPARTUM',
      'NON_PREGNANT_ONLY'
    )
  ),
  operator VARCHAR(40) NOT NULL,
  threshold_payload JSONB,
  unit VARCHAR(24),
  severity VARCHAR(24) NOT NULL CHECK (
    severity IN ('INFO', 'LOW', 'MODERATE', 'HIGH', 'EMERGENCY')
  ),
  risk_level VARCHAR(16) NOT NULL CHECK (risk_level IN ('GREEN', 'AMBER', 'ORANGE', 'RED')),
  reason TEXT NOT NULL,
  action TEXT NOT NULL,
  source_name VARCHAR(200) NOT NULL,
  source_url TEXT NOT NULL,
  source_publication_date DATE NOT NULL,
  status VARCHAR(24) NOT NULL CHECK (
    status IN ('DRAFT', 'PENDING_REVIEW', 'APPROVED', 'ACTIVE', 'DEPRECATED', 'DISABLED')
  ),
  threshold_review_status VARCHAR(32) NOT NULL CHECK (
    threshold_review_status IN ('REFERENCE_ONLY', 'NEEDS_CLINICAL_REVIEW', 'APPROVED', 'ACTIVE')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (rule_version_id, rule_id)
);

CREATE TABLE IF NOT EXISTS clinical_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_version_id UUID NOT NULL REFERENCES clinical_rule_versions(id) ON DELETE RESTRICT,
  reviewer_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewer_name VARCHAR(160) NOT NULL,
  reviewer_role VARCHAR(48) NOT NULL,
  medical_registration_ref VARCHAR(80),
  decision VARCHAR(24) NOT NULL CHECK (decision IN ('APPROVED', 'ACTIVATED', 'REJECTED', 'DEPRECATED')),
  decision_notes TEXT,
  decided_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Extend risk_evaluations with 4-tier screening risk & explanation evidence
ALTER TABLE risk_evaluations
  ADD COLUMN IF NOT EXISTS screening_risk_level VARCHAR(16) CHECK (
    screening_risk_level IS NULL OR screening_risk_level IN ('GREEN', 'AMBER', 'ORANGE', 'RED')
  ),
  ADD COLUMN IF NOT EXISTS age_group VARCHAR(32),
  ADD COLUMN IF NOT EXISTS age_estimated BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS pregnancy_overlay_applied BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS activity_affected_interpretation BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS requires_clinician_interpretation BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS explanation_payload JSONB;

-- 6. Indexes for Phase C queries
CREATE INDEX IF NOT EXISTS idx_visit_activity_visit ON visit_activity_contexts(visit_id);
CREATE INDEX IF NOT EXISTS idx_visit_activity_village ON visit_activity_contexts(village_id);
CREATE INDEX IF NOT EXISTS idx_clinical_rules_version ON clinical_rules(rule_version_id);
CREATE INDEX IF NOT EXISTS idx_clinical_approvals_version ON clinical_approvals(rule_version_id);
CREATE INDEX IF NOT EXISTS idx_risk_eval_screening_level ON risk_evaluations(screening_risk_level);

-- 7. Trigger for clinical_rule_versions updated_at
CREATE TRIGGER trg_clinical_rule_versions_updated_at
  BEFORE UPDATE ON clinical_rule_versions
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();

-- 8. Row Level Security & Least-Privilege Grants
ALTER TABLE visit_activity_contexts ENABLE ROW LEVEL SECURITY;
ALTER TABLE visit_activity_contexts FORCE ROW LEVEL SECURITY;
ALTER TABLE clinical_rule_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical_rule_versions FORCE ROW LEVEL SECURITY;
ALTER TABLE clinical_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical_rules FORCE ROW LEVEL SECURITY;
ALTER TABLE clinical_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical_approvals FORCE ROW LEVEL SECURITY;

CREATE POLICY p_visit_activity_select ON visit_activity_contexts
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR ((app_has_role('ASHA_WORKER') OR app_has_role('DOCTOR')) AND app_can_access_village(village_id))
  );

CREATE POLICY p_visit_activity_insert ON visit_activity_contexts
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.health_visits hv
      WHERE hv.id = visit_activity_contexts.visit_id
        AND (
          app_has_role('SYSTEM_ADMIN')
          OR (app_has_role('ASHA_WORKER') AND app_can_access_village(hv.village_id) AND hv.asha_worker_id = app_current_user_id())
        )
    )
  );

CREATE POLICY p_clinical_rule_versions_select ON clinical_rule_versions
  FOR SELECT USING (app_is_active_user());

CREATE POLICY p_clinical_rule_versions_write ON clinical_rule_versions
  FOR ALL USING (app_has_role('DOCTOR') OR app_has_role('SYSTEM_ADMIN'))
  WITH CHECK (app_has_role('DOCTOR') OR app_has_role('SYSTEM_ADMIN'));

CREATE POLICY p_clinical_rules_select ON clinical_rules
  FOR SELECT USING (app_is_active_user());

CREATE POLICY p_clinical_rules_write ON clinical_rules
  FOR ALL USING (app_has_role('DOCTOR') OR app_has_role('SYSTEM_ADMIN'))
  WITH CHECK (app_has_role('DOCTOR') OR app_has_role('SYSTEM_ADMIN'));

CREATE POLICY p_clinical_approvals_select ON clinical_approvals
  FOR SELECT USING (app_is_active_user());

CREATE POLICY p_clinical_approvals_insert ON clinical_approvals
  FOR INSERT WITH CHECK (app_has_role('DOCTOR') OR app_has_role('SYSTEM_ADMIN'));

GRANT SELECT, INSERT ON visit_activity_contexts TO swasthsetu_app;
GRANT SELECT, INSERT, UPDATE ON clinical_rule_versions TO swasthsetu_app;
GRANT SELECT, INSERT, UPDATE ON clinical_rules TO swasthsetu_app;
GRANT SELECT, INSERT ON clinical_approvals TO swasthsetu_app;
REVOKE DELETE ON visit_activity_contexts, clinical_rule_versions, clinical_rules, clinical_approvals FROM swasthsetu_app;

INSERT INTO schema_migrations (version, description)
VALUES ('0014', 'Add age/activity/maternal screening columns, clinical rule governance tables, and Phase C RLS policies')
ON CONFLICT (version) DO NOTHING;

COMMIT;
