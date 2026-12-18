-- =============================================================================
-- Migration: 0006_supervisor_ops_and_analytics.sql
-- Purpose:   Response tasks, coverage targets/snapshots, advisories,
--            notifications, outbreak analysis metadata, aggregate reports,
--            and background report jobs.
-- Tables (37-50):
--  37. response_tasks               38. response_task_history
--  39. village_coverage_targets     40. village_coverage_snapshots
--  41. advisories                   42. advisory_targets
--  43. advisory_delivery_status     44. notifications
--  45. notification_delivery_status 46. outbreak_analyses
--  47. outbreak_analysis_signals    48. village_aggregate_reports
--  49. report_jobs                  50. report_job_status
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS outbreak_analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  village_id UUID NOT NULL REFERENCES villages(id) ON DELETE RESTRICT,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  symptom_category VARCHAR(80) NOT NULL,
  aggregate_case_count INTEGER NOT NULL CHECK (aggregate_case_count >= 0),
  baseline_case_count NUMERIC(10, 2) CHECK (baseline_case_count IS NULL OR baseline_case_count >= 0),
  population_denominator INTEGER CHECK (population_denominator IS NULL OR population_denominator > 0),
  attack_rate_per_1000 NUMERIC(10, 4),
  analysis_method_version VARCHAR(48) NOT NULL,
  is_ai_generated BOOLEAN NOT NULL DEFAULT false,
  ai_provider VARCHAR(48),
  ai_model VARCHAR(80),
  prompt_version VARCHAR(48),
  summary_text TEXT NOT NULL,
  verification_status outbreak_verification_status NOT NULL DEFAULT 'PENDING_REVIEW',
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  is_synthetic BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_outbreak_period_order CHECK (period_end >= period_start),
  CONSTRAINT chk_outbreak_attack_rate_denominator CHECK (
    attack_rate_per_1000 IS NULL OR population_denominator IS NOT NULL
  )
);

CREATE TABLE IF NOT EXISTS outbreak_analysis_signals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outbreak_analysis_id UUID NOT NULL REFERENCES outbreak_analyses(id) ON DELETE RESTRICT,
  signal_code VARCHAR(64) NOT NULL,
  signal_description TEXT NOT NULL,
  observed_count INTEGER NOT NULL CHECK (observed_count >= 0),
  baseline_reference NUMERIC(10, 2),
  is_suppressed_small_cell BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS response_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  village_id UUID NOT NULL REFERENCES villages(id) ON DELETE RESTRICT,
  outbreak_analysis_id UUID REFERENCES outbreak_analyses(id) ON DELETE SET NULL,
  related_referral_id UUID REFERENCES referrals(id) ON DELETE SET NULL,
  task_type response_task_type NOT NULL,
  title VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  owner_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  priority priority_level NOT NULL DEFAULT 'MEDIUM',
  due_at TIMESTAMPTZ,
  status response_task_status NOT NULL DEFAULT 'NEW',
  completion_notes TEXT,
  completed_at TIMESTAMPTZ,
  is_synthetic BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS response_task_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES response_tasks(id) ON DELETE RESTRICT,
  from_status response_task_status,
  to_status response_task_status NOT NULL,
  changed_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  notes TEXT,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS village_coverage_targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  village_id UUID NOT NULL REFERENCES villages(id) ON DELETE RESTRICT,
  period_type VARCHAR(24) NOT NULL CHECK (period_type IN ('WEEKLY', 'MONTHLY', 'QUARTERLY')),
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  target_households INTEGER NOT NULL CHECK (target_households >= 0),
  target_pregnant_women INTEGER CHECK (target_pregnant_women IS NULL OR target_pregnant_women >= 0),
  target_children_under_5 INTEGER CHECK (target_children_under_5 IS NULL OR target_children_under_5 >= 0),
  target_elderly INTEGER CHECK (target_elderly IS NULL OR target_elderly >= 0),
  configured_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (village_id, period_type, period_start),
  CONSTRAINT chk_coverage_target_dates CHECK (period_end >= period_start)
);

CREATE TABLE IF NOT EXISTS village_coverage_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  village_id UUID NOT NULL REFERENCES villages(id) ON DELETE RESTRICT,
  snapshot_date DATE NOT NULL,
  total_households INTEGER NOT NULL CHECK (total_households >= 0),
  screened_households INTEGER NOT NULL CHECK (screened_households >= 0),
  total_visits INTEGER NOT NULL CHECK (total_visits >= 0),
  normal_count INTEGER NOT NULL DEFAULT 0 CHECK (normal_count >= 0),
  warning_count INTEGER NOT NULL DEFAULT 0 CHECK (warning_count >= 0),
  critical_count INTEGER NOT NULL DEFAULT 0 CHECK (critical_count >= 0),
  pregnant_screened INTEGER NOT NULL DEFAULT 0 CHECK (pregnant_screened >= 0),
  children_screened INTEGER NOT NULL DEFAULT 0 CHECK (children_screened >= 0),
  elderly_screened INTEGER NOT NULL DEFAULT 0 CHECK (elderly_screened >= 0),
  computed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (village_id, snapshot_date)
);

CREATE TABLE IF NOT EXISTS advisories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(180) NOT NULL,
  message_body TEXT NOT NULL,
  priority priority_level NOT NULL DEFAULT 'MEDIUM',
  published_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_synthetic BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS advisory_targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  advisory_id UUID NOT NULL REFERENCES advisories(id) ON DELETE CASCADE,
  target_type VARCHAR(24) NOT NULL CHECK (target_type IN ('ORGANIZATION', 'PHC', 'VILLAGE', 'USER')),
  target_entity_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (advisory_id, target_type, target_entity_id)
);

CREATE TABLE IF NOT EXISTS advisory_delivery_status (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  advisory_id UUID NOT NULL REFERENCES advisories(id) ON DELETE RESTRICT,
  recipient_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  delivery_state VARCHAR(24) NOT NULL DEFAULT 'PENDING_SYNC' CHECK (
    delivery_state IN ('PENDING_SYNC', 'DELIVERED', 'READ')
  ),
  delivered_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (advisory_id, recipient_user_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  recipient_role VARCHAR(48) NOT NULL,
  notification_type VARCHAR(48) NOT NULL,
  title VARCHAR(180) NOT NULL,
  body TEXT NOT NULL,
  entity_type VARCHAR(64),
  entity_id UUID,
  priority priority_level NOT NULL DEFAULT 'MEDIUM',
  is_synthetic BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notification_delivery_status (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id UUID NOT NULL REFERENCES notifications(id) ON DELETE RESTRICT,
  channel VARCHAR(24) NOT NULL CHECK (channel IN ('WEB_INBOX', 'MOBILE_SYNC', 'PUSH')),
  delivery_state VARCHAR(24) NOT NULL DEFAULT 'PENDING' CHECK (
    delivery_state IN ('PENDING', 'DELIVERED', 'READ', 'FAILED')
  ),
  delivered_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (notification_id, channel)
);

CREATE TABLE IF NOT EXISTS village_aggregate_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  village_id UUID REFERENCES villages(id) ON DELETE RESTRICT,
  phc_id UUID REFERENCES phcs(id) ON DELETE RESTRICT,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  aggregate_payload JSONB NOT NULL,
  small_cell_suppressed BOOLEAN NOT NULL DEFAULT true,
  minimum_cell_threshold INTEGER NOT NULL DEFAULT 5 CHECK (minimum_cell_threshold >= 1),
  is_ai_generated BOOLEAN NOT NULL DEFAULT false,
  ai_provider VARCHAR(48),
  ai_model VARCHAR(80),
  prompt_version VARCHAR(48),
  summary_text TEXT,
  review_status outbreak_verification_status NOT NULL DEFAULT 'PENDING_REVIEW',
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  generated_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  is_synthetic BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_report_period_order CHECK (period_end >= period_start)
);

CREATE TABLE IF NOT EXISTS report_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type VARCHAR(64) NOT NULL,
  requested_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  scope_entity_type VARCHAR(32) NOT NULL,
  scope_entity_id UUID,
  parameters JSONB NOT NULL DEFAULT '{}'::jsonb,
  idempotency_key VARCHAR(128) UNIQUE,
  current_status job_status NOT NULL DEFAULT 'QUEUED',
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts >= 1),
  next_retry_at TIMESTAMPTZ,
  output_report_id UUID REFERENCES village_aggregate_reports(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS report_job_status (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_job_id UUID NOT NULL REFERENCES report_jobs(id) ON DELETE RESTRICT,
  status job_status NOT NULL,
  detail_message TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_outbreak_analyses_updated_at BEFORE UPDATE ON outbreak_analyses
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();
CREATE TRIGGER trg_response_tasks_updated_at BEFORE UPDATE ON response_tasks
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();
CREATE TRIGGER trg_village_coverage_targets_updated_at BEFORE UPDATE ON village_coverage_targets
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();
CREATE TRIGGER trg_advisories_updated_at BEFORE UPDATE ON advisories
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();
CREATE TRIGGER trg_advisory_delivery_updated_at BEFORE UPDATE ON advisory_delivery_status
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();
CREATE TRIGGER trg_notification_delivery_updated_at BEFORE UPDATE ON notification_delivery_status
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();
CREATE TRIGGER trg_report_jobs_updated_at BEFORE UPDATE ON report_jobs
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();

INSERT INTO schema_migrations (version, description)
VALUES ('0006', 'Create supervisor operations, coverage, advisories, notifications, outbreak analyses, and report jobs')
ON CONFLICT (version) DO NOTHING;

COMMIT;
