-- =============================================================================
-- Migration: 0003_households_and_patients.sql
-- Purpose:   Households, household members (minimal necessary PII, no Aadhaar),
--            patient screening categories, consents, and record access audits.
-- Tables (14-19):
--  14. households                  15. household_members
--  16. patient_categories          17. patient_category_assignments
--  18. patient_consents            19. patient_record_access_events
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS households (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  village_id UUID NOT NULL REFERENCES villages(id) ON DELETE RESTRICT,
  client_generated_uuid UUID UNIQUE,
  household_label VARCHAR(80) NOT NULL,
  head_of_household_name VARCHAR(160) NOT NULL,
  minimal_address TEXT,
  record_status record_status NOT NULL DEFAULT 'ACTIVE',
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  is_synthetic BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS household_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES households(id) ON DELETE RESTRICT,
  village_id UUID NOT NULL REFERENCES villages(id) ON DELETE RESTRICT,
  client_generated_uuid UUID UNIQUE,
  full_name VARCHAR(160) NOT NULL,
  date_of_birth DATE,
  approx_age_years SMALLINT CHECK (approx_age_years IS NULL OR (approx_age_years >= 0 AND approx_age_years <= 130)),
  gender VARCHAR(24) NOT NULL CHECK (gender IN ('FEMALE', 'MALE', 'OTHER', 'UNDISCLOSED')),
  relation_to_head VARCHAR(64),
  minimal_contact_phone VARCHAR(24),
  record_status record_status NOT NULL DEFAULT 'ACTIVE',
  duplicate_of_member_id UUID REFERENCES household_members(id) ON DELETE SET NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  is_synthetic BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_member_age_or_dob CHECK (date_of_birth IS NOT NULL OR approx_age_years IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS patient_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(48) NOT NULL UNIQUE CHECK (
    code IN ('PREGNANT', 'CHILD_UNDER_5', 'ELDERLY', 'CHRONIC_BP', 'CHRONIC_DIABETES', 'CHRONIC_TB', 'GENERAL')
  ),
  display_name VARCHAR(100) NOT NULL,
  description TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS patient_category_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES household_members(id) ON DELETE RESTRICT,
  category_id UUID NOT NULL REFERENCES patient_categories(id) ON DELETE RESTRICT,
  assigned_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  UNIQUE (patient_id, category_id)
);

CREATE TABLE IF NOT EXISTS patient_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES household_members(id) ON DELETE RESTRICT,
  consent_scope VARCHAR(64) NOT NULL CHECK (
    consent_scope IN ('SCREENING_RECORDING', 'CARE_COORDINATION', 'DEIDENTIFIED_AGGREGATE_ANALYTICS')
  ),
  consent_status VARCHAR(24) NOT NULL CHECK (consent_status IN ('GRANTED', 'WITHDRAWN', 'PENDING')),
  captured_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  captured_at TIMESTAMPTZ NOT NULL,
  withdrawn_at TIMESTAMPTZ,
  policy_version VARCHAR(32) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS patient_record_access_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES household_members(id) ON DELETE RESTRICT,
  actor_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  actor_role VARCHAR(48) NOT NULL,
  access_purpose VARCHAR(80) NOT NULL,
  workflow_context VARCHAR(80) NOT NULL,
  correlation_id VARCHAR(128),
  accessed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_households_updated_at BEFORE UPDATE ON households
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();
CREATE TRIGGER trg_household_members_updated_at BEFORE UPDATE ON household_members
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();

INSERT INTO schema_migrations (version, description)
VALUES ('0003', 'Create households, household members, screening categories, consents, and access audit')
ON CONFLICT (version) DO NOTHING;

COMMIT;
