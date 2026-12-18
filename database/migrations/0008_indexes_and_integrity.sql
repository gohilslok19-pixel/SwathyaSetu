-- =============================================================================
-- Migration: 0008_indexes_and_integrity.sql
-- Purpose:   Access-pattern indexes, composite indexes for dashboards and sync,
--            append-only immutability triggers, and referral state transition
--            validation triggers.
-- =============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Organization, Users, and Area Scoping Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_phcs_organization_id ON phcs (organization_id);
CREATE INDEX IF NOT EXISTS idx_villages_phc_id ON villages (phc_id);
CREATE INDEX IF NOT EXISTS idx_users_auth_user_id ON users (auth_user_id) WHERE auth_user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_users_status ON users (status);
CREATE INDEX IF NOT EXISTS idx_user_role_assignments_role_active ON user_role_assignments (role_id, is_active);
CREATE INDEX IF NOT EXISTS idx_user_phc_assignments_phc_active ON user_phc_assignments (phc_id, is_active);
CREATE INDEX IF NOT EXISTS idx_user_village_assignments_village_active ON user_village_assignments (village_id, is_active);

-- ---------------------------------------------------------------------------
-- 2. Households & Patients Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_households_village_status ON households (village_id, record_status);
CREATE INDEX IF NOT EXISTS idx_household_members_household_id ON household_members (household_id);
CREATE INDEX IF NOT EXISTS idx_household_members_village_status ON household_members (village_id, record_status);
CREATE INDEX IF NOT EXISTS idx_patient_category_assignments_cat_active ON patient_category_assignments (category_id, is_active);

-- ---------------------------------------------------------------------------
-- 3. Health Visits, Vitals & Risk Evaluation Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_health_visits_patient_recorded ON health_visits (patient_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_health_visits_village_recorded ON health_visits (village_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_health_visits_asha_recorded ON health_visits (asha_worker_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_health_visits_server_received ON health_visits (server_received_at DESC);
CREATE INDEX IF NOT EXISTS idx_health_visits_sync_batch_id ON health_visits (sync_batch_id) WHERE sync_batch_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_visit_vitals_visit_id ON visit_vitals (visit_id);
CREATE INDEX IF NOT EXISTS idx_visit_symptoms_visit_id ON visit_symptoms (visit_id);

CREATE INDEX IF NOT EXISTS idx_risk_evaluations_visit_id ON risk_evaluations (visit_id);
CREATE INDEX IF NOT EXISTS idx_risk_evaluations_village_level_time ON risk_evaluations (village_id, risk_category, evaluated_at DESC);
CREATE INDEX IF NOT EXISTS idx_risk_eval_reasons_eval_id ON risk_evaluation_reasons (risk_evaluation_id);

-- ---------------------------------------------------------------------------
-- 4. Referrals, Doctor Workflow & Assignments Indexes
-- ---------------------------------------------------------------------------
-- Supports Doctor Triage Queue (severity first, then recency)
CREATE INDEX IF NOT EXISTS idx_referrals_triage_queue ON referrals (assigned_phc_id, status, severity, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_referrals_patient_id ON referrals (patient_id);
CREATE INDEX IF NOT EXISTS idx_referrals_village_status ON referrals (village_id, status);
CREATE INDEX IF NOT EXISTS idx_referral_history_referral_id ON referral_status_history (referral_id, changed_at DESC);

CREATE INDEX IF NOT EXISTS idx_doctor_advice_asha_delivery ON doctor_advice (target_asha_user_id, delivery_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_follow_ups_asha_due ON follow_ups (assigned_asha_id, status, due_at);

CREATE INDEX IF NOT EXISTS idx_doc_village_assign_village ON doctor_village_assignments (village_id, status);
CREATE INDEX IF NOT EXISTS idx_doc_village_assign_doctor ON doctor_village_assignments (doctor_user_id, status);
CREATE INDEX IF NOT EXISTS idx_doc_camp_assign_village_date ON doctor_camp_assignments (village_id, scheduled_date DESC);

-- ---------------------------------------------------------------------------
-- 5. Supervisor Operations, Advisories, Notifications & Analytics Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_response_tasks_village_status_due ON response_tasks (village_id, status, due_at);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_time ON notifications (recipient_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_advisory_delivery_recipient_state ON advisory_delivery_status (recipient_user_id, delivery_state);
CREATE INDEX IF NOT EXISTS idx_outbreak_analyses_village_period ON outbreak_analyses (village_id, period_end DESC);
CREATE INDEX IF NOT EXISTS idx_report_jobs_status_retry ON report_jobs (current_status, next_retry_at);

-- ---------------------------------------------------------------------------
-- 6. Sync & Audit Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_sync_batches_user_received ON sync_batches (user_id, received_at DESC);
CREATE INDEX IF NOT EXISTS idx_sync_items_batch_status ON sync_items (batch_id, status);
CREATE INDEX IF NOT EXISTS idx_sync_conflicts_status ON sync_conflicts (resolution_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_events_actor_time ON audit_events (actor_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_events_entity ON audit_events (entity_type, entity_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_time ON security_events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_login_events_user_time ON login_events (user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_access_denied_time ON access_denied_events (occurred_at DESC);

-- ---------------------------------------------------------------------------
-- 7. Append-Only Protection Trigger (Prevents deletion/mutation of immutable logs & visits)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION prevent_immutable_record_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Operation % is prohibited on append-only table %', TG_OP, TG_TABLE_NAME
    USING ERRCODE = 'restrict_violation';
END;
$$;

-- Health visits cannot be deleted (corrections append a new visit with supersedes_visit_id)
CREATE TRIGGER trg_health_visits_no_delete
  BEFORE DELETE ON health_visits
  FOR EACH ROW EXECUTE FUNCTION prevent_immutable_record_mutation();

-- Audit & security logs are strictly append-only (no UPDATE or DELETE)
CREATE TRIGGER trg_audit_events_immutable
  BEFORE UPDATE OR DELETE ON audit_events
  FOR EACH ROW EXECUTE FUNCTION prevent_immutable_record_mutation();

CREATE TRIGGER trg_security_events_immutable
  BEFORE UPDATE OR DELETE ON security_events
  FOR EACH ROW EXECUTE FUNCTION prevent_immutable_record_mutation();

CREATE TRIGGER trg_login_events_immutable
  BEFORE UPDATE OR DELETE ON login_events
  FOR EACH ROW EXECUTE FUNCTION prevent_immutable_record_mutation();

CREATE TRIGGER trg_access_denied_events_immutable
  BEFORE UPDATE OR DELETE ON access_denied_events
  FOR EACH ROW EXECUTE FUNCTION prevent_immutable_record_mutation();

CREATE TRIGGER trg_data_export_events_immutable
  BEFORE UPDATE OR DELETE ON data_export_events
  FOR EACH ROW EXECUTE FUNCTION prevent_immutable_record_mutation();

CREATE TRIGGER trg_referral_status_history_immutable
  BEFORE UPDATE OR DELETE ON referral_status_history
  FOR EACH ROW EXECUTE FUNCTION prevent_immutable_record_mutation();

-- ---------------------------------------------------------------------------
-- 8. Referral State Transition Validation Trigger
--    Enforces: NEW -> REVIEWED -> REFERRED -> TREATED (+ NEEDS_FOLLOW_UP / CANCELLED / CLOSED)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION enforce_referral_status_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status = OLD.status THEN
    RETURN NEW;
  END IF;

  IF OLD.status = 'NEW' AND NEW.status IN ('REVIEWED', 'REFERRED', 'CANCELLED') THEN
    RETURN NEW;
  ELSIF OLD.status = 'REVIEWED' AND NEW.status IN ('REFERRED', 'TREATED', 'NEEDS_FOLLOW_UP', 'CANCELLED') THEN
    RETURN NEW;
  ELSIF OLD.status = 'REFERRED' AND NEW.status IN ('TREATED', 'NEEDS_FOLLOW_UP', 'CANCELLED') THEN
    RETURN NEW;
  ELSIF OLD.status = 'NEEDS_FOLLOW_UP' AND NEW.status IN ('REVIEWED', 'REFERRED', 'TREATED', 'CANCELLED') THEN
    RETURN NEW;
  ELSIF OLD.status = 'TREATED' AND NEW.status IN ('CLOSED', 'NEEDS_FOLLOW_UP') THEN
    RETURN NEW;
  ELSIF OLD.status = 'CANCELLED' AND NEW.status = 'CLOSED' THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Invalid referral status transition from % to %', OLD.status, NEW.status
    USING ERRCODE = 'check_violation';
END;
$$;

CREATE TRIGGER trg_referrals_status_transition
  BEFORE UPDATE OF status ON referrals
  FOR EACH ROW EXECUTE FUNCTION enforce_referral_status_transition();

INSERT INTO schema_migrations (version, description)
VALUES ('0008', 'Create access-pattern indexes, append-only triggers, and referral state transition guard')
ON CONFLICT (version) DO NOTHING;

COMMIT;
