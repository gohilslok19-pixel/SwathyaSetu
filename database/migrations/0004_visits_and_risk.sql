-- =============================================================================
-- Migration: 0004_visits_and_risk.sql
-- Purpose:   Append-only health screening visits, typed vitals with units,
--            symptoms, screening categories, notes, versioned risk rule sets,
--            and risk evaluations with explicit reasons.
-- Tables (20-27):
--  20. health_visits               21. visit_vitals
--  22. visit_symptoms              23. visit_screening_categories
--  24. visit_notes                 25. risk_rule_sets
--  26. risk_evaluations            27. risk_evaluation_reasons
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS risk_rule_sets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version VARCHAR(48) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  clinical_reviewer VARCHAR(160) NOT NULL,
  approved_at TIMESTAMPTZ,
  rules_checksum VARCHAR(128) NOT NULL,
  rule_config JSONB NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT false,
  is_synthetic BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS health_visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_event_uuid UUID NOT NULL UNIQUE,
  patient_id UUID NOT NULL REFERENCES household_members(id) ON DELETE RESTRICT,
  household_id UUID NOT NULL REFERENCES households(id) ON DELETE RESTRICT,
  village_id UUID NOT NULL REFERENCES villages(id) ON DELETE RESTRICT,
  asha_worker_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  primary_category_code VARCHAR(48) NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL,
  server_received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  origin_mode VARCHAR(16) NOT NULL CHECK (origin_mode IN ('OFFLINE', 'ONLINE')),
  sync_batch_id UUID,
  record_status record_status NOT NULL DEFAULT 'ACTIVE',
  supersedes_visit_id UUID REFERENCES health_visits(id) ON DELETE RESTRICT,
  is_synthetic BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS visit_vitals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID NOT NULL REFERENCES health_visits(id) ON DELETE RESTRICT,
  measurement_type VARCHAR(64) NOT NULL CHECK (
    measurement_type IN (
      'BP_SYSTOLIC',
      'BP_DIASTOLIC',
      'TEMPERATURE',
      'BLOOD_SUGAR',
      'SPO2',
      'WEIGHT',
      'PULSE_RATE',
      'RESPIRATORY_RATE',
      'MUAC'
    )
  ),
  numeric_value NUMERIC(10, 2) NOT NULL,
  unit VARCHAR(24) NOT NULL CHECK (
    unit IN ('mmHg', 'degC', 'degF', 'mg/dL', 'mmol/L', 'percent', 'kg', 'bpm', 'breaths/min', 'cm')
  ),
  measured_at TIMESTAMPTZ NOT NULL,
  source VARCHAR(32) NOT NULL CHECK (source IN ('DEVICE_MANUAL', 'DEVICE_BLUETOOTH', 'SERVER_VERIFIED')),
  validation_status VARCHAR(32) NOT NULL DEFAULT 'VALID' CHECK (
    validation_status IN ('VALID', 'OUT_OF_PLAUSIBLE_BOUNDS', 'NEEDS_REVIEW')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS visit_symptoms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID NOT NULL REFERENCES health_visits(id) ON DELETE RESTRICT,
  symptom_code VARCHAR(64) NOT NULL,
  symptom_label VARCHAR(120) NOT NULL,
  severity VARCHAR(24) CHECK (severity IN ('MILD', 'MODERATE', 'SEVERE', 'DANGER_SIGN')),
  duration_days SMALLINT CHECK (duration_days IS NULL OR duration_days >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (visit_id, symptom_code)
);

CREATE TABLE IF NOT EXISTS visit_screening_categories (
  visit_id UUID NOT NULL REFERENCES health_visits(id) ON DELETE RESTRICT,
  category_id UUID NOT NULL REFERENCES patient_categories(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (visit_id, category_id)
);

CREATE TABLE IF NOT EXISTS visit_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID NOT NULL REFERENCES health_visits(id) ON DELETE RESTRICT,
  author_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  note_type VARCHAR(32) NOT NULL DEFAULT 'FIELD_OBSERVATION' CHECK (
    note_type IN ('FIELD_OBSERVATION', 'CORRECTION_REASON')
  ),
  note_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS risk_evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID NOT NULL REFERENCES health_visits(id) ON DELETE RESTRICT,
  patient_id UUID NOT NULL REFERENCES household_members(id) ON DELETE RESTRICT,
  village_id UUID NOT NULL REFERENCES villages(id) ON DELETE RESTRICT,
  rule_set_id UUID NOT NULL REFERENCES risk_rule_sets(id) ON DELETE RESTRICT,
  rule_version VARCHAR(48) NOT NULL,
  risk_category risk_level NOT NULL,
  evaluation_source evaluation_source NOT NULL,
  evaluated_at TIMESTAMPTZ NOT NULL,
  review_status evaluation_review_status NOT NULL DEFAULT 'UNREVIEWED',
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS risk_evaluation_reasons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  risk_evaluation_id UUID NOT NULL REFERENCES risk_evaluations(id) ON DELETE RESTRICT,
  reason_code VARCHAR(64) NOT NULL,
  reason_text TEXT NOT NULL,
  measurement_type VARCHAR(64),
  recorded_value_text VARCHAR(64),
  unit VARCHAR(24),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO schema_migrations (version, description)
VALUES ('0004', 'Create append-only health visits, typed vitals, symptoms, risk rule sets, and risk evaluations')
ON CONFLICT (version) DO NOTHING;

COMMIT;
