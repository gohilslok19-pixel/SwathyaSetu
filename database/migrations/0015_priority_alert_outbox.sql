-- =============================================================================
-- Migration: 0015_priority_alert_outbox.sql
-- Purpose:   Transactional priority alert outbox for RED and ORANGE screenings.
--            Guarantees critical clinical alerts bypass AI/PDF/analytics,
--            persist atomically with the health visit & risk evaluation, and
--            remain retrievable upon Doctor/Supervisor reconnection.
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS priority_alert_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID NOT NULL REFERENCES health_visits(id),
  patient_id UUID NOT NULL REFERENCES household_members(id),
  village_id UUID NOT NULL REFERENCES villages(id),
  risk_evaluation_id UUID NOT NULL REFERENCES risk_evaluations(id),
  screening_risk_level VARCHAR(16) NOT NULL CHECK (screening_risk_level IN ('ORANGE', 'RED')),
  alert_reasons TEXT[] NOT NULL,
  rule_version VARCHAR(64) NOT NULL,
  delivery_status VARCHAR(24) NOT NULL DEFAULT 'PENDING' CHECK (
    delivery_status IN ('PENDING', 'DISPATCHED', 'ACKNOWLEDGED', 'FAILED')
  ),
  bypassed_ai_pipeline BOOLEAN NOT NULL DEFAULT true CHECK (bypassed_ai_pipeline = true),
  retry_count INTEGER NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  dispatched_at TIMESTAMPTZ,
  acknowledged_at TIMESTAMPTZ,
  acknowledged_by_user_id UUID REFERENCES users(id),
  UNIQUE (visit_id, risk_evaluation_id)
);

CREATE INDEX IF NOT EXISTS idx_priority_alert_village_status
  ON priority_alert_outbox(village_id, delivery_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_priority_alert_level_created
  ON priority_alert_outbox(screening_risk_level, created_at DESC);

ALTER TABLE priority_alert_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE priority_alert_outbox FORCE ROW LEVEL SECURITY;

CREATE POLICY p_priority_alert_outbox_select ON priority_alert_outbox
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR (
      (app_has_role('DOCTOR') OR app_has_role('SUPERVISOR') OR app_has_role('ASHA_WORKER'))
      AND app_can_access_village(village_id)
    )
  );

CREATE POLICY p_priority_alert_outbox_insert ON priority_alert_outbox
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.health_visits hv
      WHERE hv.id = priority_alert_outbox.visit_id
        AND (
          app_has_role('SYSTEM_ADMIN')
          OR (
            (app_has_role('ASHA_WORKER') OR app_has_role('DOCTOR'))
            AND app_can_access_village(hv.village_id)
          )
        )
    )
  );

CREATE POLICY p_priority_alert_outbox_update ON priority_alert_outbox
  FOR UPDATE USING (
    app_has_role('SYSTEM_ADMIN')
    OR ((app_has_role('DOCTOR') OR app_has_role('SUPERVISOR')) AND app_can_access_village(village_id))
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR ((app_has_role('DOCTOR') OR app_has_role('SUPERVISOR')) AND app_can_access_village(village_id))
  );

GRANT SELECT, INSERT, UPDATE ON priority_alert_outbox TO swasthsetu_app;
REVOKE DELETE ON priority_alert_outbox FROM swasthsetu_app;

INSERT INTO schema_migrations (version, description)
VALUES ('0015', 'Add priority_alert_outbox table with AI-bypass invariant and RLS policies')
ON CONFLICT (version) DO NOTHING;

COMMIT;
