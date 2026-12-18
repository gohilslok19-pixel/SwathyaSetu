-- =============================================================================
-- Migration: 0005_referrals_and_clinical.sql
-- Purpose:   Referrals with transition history, doctor notes/advice, follow-ups,
--            default village/camp doctor assignments, and exceptional individual
--            patient visit requests.
-- Tables (28-36):
--  28. referrals                        29. referral_status_history
--  30. doctor_notes                     31. doctor_advice
--  32. follow_ups                       33. follow_up_history
--  34. individual_doctor_visit_requests 35. doctor_village_assignments
--  36. doctor_camp_assignments
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_event_uuid UUID UNIQUE,
  patient_id UUID NOT NULL REFERENCES household_members(id) ON DELETE RESTRICT,
  visit_id UUID NOT NULL REFERENCES health_visits(id) ON DELETE RESTRICT,
  village_id UUID NOT NULL REFERENCES villages(id) ON DELETE RESTRICT,
  risk_evaluation_id UUID REFERENCES risk_evaluations(id) ON DELETE RESTRICT,
  severity risk_level NOT NULL,
  referral_reasons JSONB NOT NULL,
  destination_facility VARCHAR(160),
  assigned_phc_id UUID NOT NULL REFERENCES phcs(id) ON DELETE RESTRICT,
  assigned_doctor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  status referral_status NOT NULL DEFAULT 'NEW',
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  reviewed_at TIMESTAMPTZ,
  referred_at TIMESTAMPTZ,
  treated_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  is_synthetic BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS referral_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_id UUID NOT NULL REFERENCES referrals(id) ON DELETE RESTRICT,
  from_status referral_status,
  to_status referral_status NOT NULL,
  changed_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  change_reason TEXT,
  destination_facility VARCHAR(160),
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS doctor_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES household_members(id) ON DELETE RESTRICT,
  visit_id UUID REFERENCES health_visits(id) ON DELETE RESTRICT,
  referral_id UUID REFERENCES referrals(id) ON DELETE RESTRICT,
  doctor_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  note_category VARCHAR(48) NOT NULL DEFAULT 'CLINICAL_REVIEW' CHECK (
    note_category IN ('CLINICAL_REVIEW', 'REFERRAL_NOTE', 'FOLLOW_UP_PLAN')
  ),
  note_text TEXT NOT NULL,
  is_synthetic BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS doctor_advice (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES household_members(id) ON DELETE RESTRICT,
  referral_id UUID REFERENCES referrals(id) ON DELETE RESTRICT,
  doctor_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  target_asha_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  advice_text TEXT NOT NULL,
  recommend_repeat_screening BOOLEAN NOT NULL DEFAULT false,
  recommend_phc_attendance BOOLEAN NOT NULL DEFAULT false,
  send_to_asha_inbox BOOLEAN NOT NULL DEFAULT true,
  delivery_status VARCHAR(32) NOT NULL DEFAULT 'QUEUED' CHECK (
    delivery_status IN ('QUEUED', 'SYNCED_TO_DEVICE', 'READ_BY_ASHA')
  ),
  synced_to_device_at TIMESTAMPTZ,
  read_by_asha_at TIMESTAMPTZ,
  is_synthetic BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS follow_ups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES household_members(id) ON DELETE RESTRICT,
  visit_id UUID NOT NULL REFERENCES health_visits(id) ON DELETE RESTRICT,
  referral_id UUID REFERENCES referrals(id) ON DELETE RESTRICT,
  assigned_asha_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  due_at TIMESTAMPTZ NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'SCHEDULED' CHECK (
    status IN ('SCHEDULED', 'COMPLETED', 'MISSED', 'CANCELLED')
  ),
  completed_visit_id UUID REFERENCES health_visits(id) ON DELETE RESTRICT,
  completed_at TIMESTAMPTZ,
  is_synthetic BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS follow_up_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  follow_up_id UUID NOT NULL REFERENCES follow_ups(id) ON DELETE RESTRICT,
  from_status VARCHAR(32),
  to_status VARCHAR(32) NOT NULL,
  changed_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  notes TEXT,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS doctor_village_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  village_id UUID NOT NULL REFERENCES villages(id) ON DELETE RESTRICT,
  phc_id UUID NOT NULL REFERENCES phcs(id) ON DELETE RESTRICT,
  doctor_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  assigned_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  scheduled_start_at TIMESTAMPTZ NOT NULL,
  scheduled_end_at TIMESTAMPTZ,
  assignment_reason TEXT NOT NULL,
  priority priority_level NOT NULL DEFAULT 'MEDIUM',
  status assignment_status NOT NULL DEFAULT 'PENDING',
  completion_notes TEXT,
  is_synthetic BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS doctor_camp_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  village_id UUID NOT NULL REFERENCES villages(id) ON DELETE RESTRICT,
  phc_id UUID NOT NULL REFERENCES phcs(id) ON DELETE RESTRICT,
  doctor_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  organized_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  camp_title VARCHAR(160) NOT NULL,
  camp_location_label VARCHAR(160) NOT NULL,
  scheduled_date DATE NOT NULL,
  start_time TIME,
  end_time TIME,
  status assignment_status NOT NULL DEFAULT 'PENDING',
  summary_notes TEXT,
  is_synthetic BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Exceptional workflow only: when a critical patient cannot safely travel to PHC
CREATE TABLE IF NOT EXISTS individual_doctor_visit_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES household_members(id) ON DELETE RESTRICT,
  village_id UUID NOT NULL REFERENCES villages(id) ON DELETE RESTRICT,
  referral_id UUID REFERENCES referrals(id) ON DELETE RESTRICT,
  requested_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  assigned_doctor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  reason_for_exception TEXT NOT NULL,
  cannot_travel_justification TEXT NOT NULL,
  urgency priority_level NOT NULL DEFAULT 'URGENT',
  scheduled_visit_at TIMESTAMPTZ,
  status assignment_status NOT NULL DEFAULT 'PENDING',
  completion_notes TEXT,
  is_synthetic BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_referrals_updated_at BEFORE UPDATE ON referrals
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();
CREATE TRIGGER trg_doctor_notes_updated_at BEFORE UPDATE ON doctor_notes
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();
CREATE TRIGGER trg_doctor_advice_updated_at BEFORE UPDATE ON doctor_advice
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();
CREATE TRIGGER trg_follow_ups_updated_at BEFORE UPDATE ON follow_ups
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();
CREATE TRIGGER trg_doctor_village_assignments_updated_at BEFORE UPDATE ON doctor_village_assignments
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();
CREATE TRIGGER trg_doctor_camp_assignments_updated_at BEFORE UPDATE ON doctor_camp_assignments
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();
CREATE TRIGGER trg_individual_visit_requests_updated_at BEFORE UPDATE ON individual_doctor_visit_requests
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();

INSERT INTO schema_migrations (version, description)
VALUES ('0005', 'Create referrals, referral history, doctor notes/advice, follow-ups, and doctor assignments')
ON CONFLICT (version) DO NOTHING;

COMMIT;
