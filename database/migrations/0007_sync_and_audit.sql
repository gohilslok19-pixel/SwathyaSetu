-- =============================================================================
-- Migration: 0007_sync_and_audit.sql
-- Purpose:   Offline mobile sync tracking, conflicts, device registry,
--            append-only audit/security/login/access-denied/export logs, and
--            retention job metadata.
-- Tables (51-61):
--  51. sync_batches                 52. sync_items
--  53. sync_conflicts               54. sync_device_registry
--  55. sync_error_events            56. audit_events
--  57. security_events              58. login_events
--  59. access_denied_events         60. data_export_events
--  61. retention_jobs
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS sync_device_registry (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_uuid UUID NOT NULL UNIQUE,
  assigned_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  device_label VARCHAR(120),
  os_version VARCHAR(48),
  app_version VARCHAR(48),
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_seen_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sync_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_batch_uuid UUID NOT NULL UNIQUE,
  device_id UUID NOT NULL REFERENCES sync_device_registry(id) ON DELETE RESTRICT,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  client_app_version VARCHAR(48) NOT NULL,
  batch_created_at TIMESTAMPTZ NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status sync_batch_status NOT NULL DEFAULT 'RECEIVED',
  item_count INTEGER NOT NULL CHECK (item_count >= 0 AND item_count <= 200),
  accepted_count INTEGER NOT NULL DEFAULT 0 CHECK (accepted_count >= 0),
  rejected_count INTEGER NOT NULL DEFAULT 0 CHECK (rejected_count >= 0),
  retry_count INTEGER NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
  correlation_id VARCHAR(128),
  completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS sync_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES sync_batches(id) ON DELETE RESTRICT,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  entity_type VARCHAR(48) NOT NULL CHECK (
    entity_type IN ('HOUSEHOLD', 'HOUSEHOLD_MEMBER', 'HEALTH_VISIT', 'REFERRAL', 'FOLLOW_UP')
  ),
  client_event_uuid UUID NOT NULL,
  target_entity_id UUID,
  status sync_item_status NOT NULL DEFAULT 'PENDING',
  error_category VARCHAR(48),
  error_code VARCHAR(64),
  error_message_safe TEXT,
  retryable BOOLEAN NOT NULL DEFAULT false,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (entity_type, client_event_uuid)
);

CREATE TABLE IF NOT EXISTS sync_conflicts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sync_item_id UUID NOT NULL REFERENCES sync_items(id) ON DELETE RESTRICT,
  entity_type VARCHAR(48) NOT NULL,
  entity_id UUID,
  conflict_reason VARCHAR(120) NOT NULL,
  resolution_status VARCHAR(32) NOT NULL DEFAULT 'OPEN' CHECK (
    resolution_status IN ('OPEN', 'RESOLVED_SERVER_KEPT', 'RESOLVED_MERGED', 'DISMISSED')
  ),
  resolved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ,
  resolution_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sync_error_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID REFERENCES sync_batches(id) ON DELETE SET NULL,
  sync_item_id UUID REFERENCES sync_items(id) ON DELETE SET NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  error_category VARCHAR(48) NOT NULL,
  error_code VARCHAR(64) NOT NULL,
  safe_diagnostic_message TEXT NOT NULL,
  correlation_id VARCHAR(128),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Link health_visits.sync_batch_id back to sync_batches
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_health_visits_sync_batch'
  ) THEN
    ALTER TABLE health_visits
      ADD CONSTRAINT fk_health_visits_sync_batch
      FOREIGN KEY (sync_batch_id) REFERENCES sync_batches(id) ON DELETE RESTRICT;
  END IF;
END
$$;

-- Append-only audit & security event tables (never log passwords, tokens, or raw clinical payloads)
CREATE TABLE IF NOT EXISTS audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES users(id) ON DELETE RESTRICT,
  actor_role VARCHAR(48) NOT NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(64) NOT NULL,
  entity_id UUID,
  reason TEXT,
  safe_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  correlation_id VARCHAR(128),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS security_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES users(id) ON DELETE RESTRICT,
  event_type VARCHAR(64) NOT NULL,
  severity priority_level NOT NULL DEFAULT 'MEDIUM',
  summary TEXT NOT NULL,
  safe_context JSONB NOT NULL DEFAULT '{}'::jsonb,
  correlation_id VARCHAR(128),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS login_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE RESTRICT,
  identifier_attempted_hash VARCHAR(128),
  outcome VARCHAR(32) NOT NULL CHECK (outcome IN ('SUCCESS', 'FAILED_CREDENTIALS', 'LOCKED', 'LOGOUT')),
  client_surface VARCHAR(24) NOT NULL CHECK (client_surface IN ('WEB', 'ANDROID', 'API')),
  failure_reason_code VARCHAR(64),
  correlation_id VARCHAR(128),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS access_denied_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES users(id) ON DELETE RESTRICT,
  actor_role VARCHAR(48),
  attempted_resource VARCHAR(160) NOT NULL,
  attempted_action VARCHAR(64) NOT NULL,
  denial_reason VARCHAR(120) NOT NULL,
  correlation_id VARCHAR(128),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS data_export_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  actor_role VARCHAR(48) NOT NULL,
  export_type VARCHAR(64) NOT NULL,
  scope_summary VARCHAR(160) NOT NULL,
  record_count INTEGER CHECK (record_count IS NULL OR record_count >= 0),
  contains_pii BOOLEAN NOT NULL DEFAULT false,
  approval_reference VARCHAR(120),
  correlation_id VARCHAR(128),
  exported_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS retention_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_domain VARCHAR(64) NOT NULL,
  retention_days INTEGER CHECK (retention_days IS NULL OR retention_days > 0),
  policy_approved BOOLEAN NOT NULL DEFAULT false,
  status job_status NOT NULL DEFAULT 'QUEUED',
  records_evaluated INTEGER NOT NULL DEFAULT 0 CHECK (records_evaluated >= 0),
  records_archived INTEGER NOT NULL DEFAULT 0 CHECK (records_archived >= 0),
  dry_run BOOLEAN NOT NULL DEFAULT true,
  executed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_sync_device_registry_updated_at BEFORE UPDATE ON sync_device_registry
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();

INSERT INTO schema_migrations (version, description)
VALUES ('0007', 'Create offline sync tracking, conflict resolution, and append-only audit/security tables')
ON CONFLICT (version) DO NOTHING;

COMMIT;
