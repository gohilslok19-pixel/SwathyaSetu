-- =============================================================================
-- Migration: 0010_rls_policies.sql
-- Purpose:   Enable and FORCE Row Level Security across all SwasthSetu tables,
--            enforcing role, organization/PHC/village scope, clinical privacy,
--            and fail-closed authorization for deactivated/unauthenticated users.
-- =============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Enable and FORCE RLS on every table (61 core tables + schema_migrations)
-- ---------------------------------------------------------------------------
ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE schema_migrations FORCE ROW LEVEL SECURITY;

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations FORCE ROW LEVEL SECURITY;
ALTER TABLE phcs ENABLE ROW LEVEL SECURITY;
ALTER TABLE phcs FORCE ROW LEVEL SECURITY;
ALTER TABLE villages ENABLE ROW LEVEL SECURITY;
ALTER TABLE villages FORCE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE users FORCE ROW LEVEL SECURITY;
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles FORCE ROW LEVEL SECURITY;
ALTER TABLE permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE permissions FORCE ROW LEVEL SECURITY;
ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_permissions FORCE ROW LEVEL SECURITY;
ALTER TABLE user_role_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_role_assignments FORCE ROW LEVEL SECURITY;
ALTER TABLE user_phc_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_phc_assignments FORCE ROW LEVEL SECURITY;
ALTER TABLE user_village_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_village_assignments FORCE ROW LEVEL SECURITY;
ALTER TABLE asha_worker_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE asha_worker_profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE doctor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE doctor_profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE supervisor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE supervisor_profiles FORCE ROW LEVEL SECURITY;

ALTER TABLE households ENABLE ROW LEVEL SECURITY;
ALTER TABLE households FORCE ROW LEVEL SECURITY;
ALTER TABLE household_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE household_members FORCE ROW LEVEL SECURITY;
ALTER TABLE patient_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_categories FORCE ROW LEVEL SECURITY;
ALTER TABLE patient_category_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_category_assignments FORCE ROW LEVEL SECURITY;
ALTER TABLE patient_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_consents FORCE ROW LEVEL SECURITY;
ALTER TABLE patient_record_access_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_record_access_events FORCE ROW LEVEL SECURITY;

ALTER TABLE risk_rule_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE risk_rule_sets FORCE ROW LEVEL SECURITY;
ALTER TABLE health_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE health_visits FORCE ROW LEVEL SECURITY;
ALTER TABLE visit_vitals ENABLE ROW LEVEL SECURITY;
ALTER TABLE visit_vitals FORCE ROW LEVEL SECURITY;
ALTER TABLE visit_symptoms ENABLE ROW LEVEL SECURITY;
ALTER TABLE visit_symptoms FORCE ROW LEVEL SECURITY;
ALTER TABLE visit_screening_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE visit_screening_categories FORCE ROW LEVEL SECURITY;
ALTER TABLE visit_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE visit_notes FORCE ROW LEVEL SECURITY;
ALTER TABLE risk_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE risk_evaluations FORCE ROW LEVEL SECURITY;
ALTER TABLE risk_evaluation_reasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE risk_evaluation_reasons FORCE ROW LEVEL SECURITY;

ALTER TABLE referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE referrals FORCE ROW LEVEL SECURITY;
ALTER TABLE referral_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE referral_status_history FORCE ROW LEVEL SECURITY;
ALTER TABLE doctor_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE doctor_notes FORCE ROW LEVEL SECURITY;
ALTER TABLE doctor_advice ENABLE ROW LEVEL SECURITY;
ALTER TABLE doctor_advice FORCE ROW LEVEL SECURITY;
ALTER TABLE follow_ups ENABLE ROW LEVEL SECURITY;
ALTER TABLE follow_ups FORCE ROW LEVEL SECURITY;
ALTER TABLE follow_up_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE follow_up_history FORCE ROW LEVEL SECURITY;
ALTER TABLE doctor_village_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE doctor_village_assignments FORCE ROW LEVEL SECURITY;
ALTER TABLE doctor_camp_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE doctor_camp_assignments FORCE ROW LEVEL SECURITY;
ALTER TABLE individual_doctor_visit_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE individual_doctor_visit_requests FORCE ROW LEVEL SECURITY;

ALTER TABLE outbreak_analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE outbreak_analyses FORCE ROW LEVEL SECURITY;
ALTER TABLE outbreak_analysis_signals ENABLE ROW LEVEL SECURITY;
ALTER TABLE outbreak_analysis_signals FORCE ROW LEVEL SECURITY;
ALTER TABLE response_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE response_tasks FORCE ROW LEVEL SECURITY;
ALTER TABLE response_task_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE response_task_history FORCE ROW LEVEL SECURITY;
ALTER TABLE village_coverage_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE village_coverage_targets FORCE ROW LEVEL SECURITY;
ALTER TABLE village_coverage_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE village_coverage_snapshots FORCE ROW LEVEL SECURITY;
ALTER TABLE advisories ENABLE ROW LEVEL SECURITY;
ALTER TABLE advisories FORCE ROW LEVEL SECURITY;
ALTER TABLE advisory_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE advisory_targets FORCE ROW LEVEL SECURITY;
ALTER TABLE advisory_delivery_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE advisory_delivery_status FORCE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications FORCE ROW LEVEL SECURITY;
ALTER TABLE notification_delivery_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_delivery_status FORCE ROW LEVEL SECURITY;
ALTER TABLE village_aggregate_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE village_aggregate_reports FORCE ROW LEVEL SECURITY;
ALTER TABLE report_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE report_jobs FORCE ROW LEVEL SECURITY;
ALTER TABLE report_job_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE report_job_status FORCE ROW LEVEL SECURITY;

ALTER TABLE sync_device_registry ENABLE ROW LEVEL SECURITY;
ALTER TABLE sync_device_registry FORCE ROW LEVEL SECURITY;
ALTER TABLE sync_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE sync_batches FORCE ROW LEVEL SECURITY;
ALTER TABLE sync_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE sync_items FORCE ROW LEVEL SECURITY;
ALTER TABLE sync_conflicts ENABLE ROW LEVEL SECURITY;
ALTER TABLE sync_conflicts FORCE ROW LEVEL SECURITY;
ALTER TABLE sync_error_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE sync_error_events FORCE ROW LEVEL SECURITY;

ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events FORCE ROW LEVEL SECURITY;
ALTER TABLE security_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_events FORCE ROW LEVEL SECURITY;
ALTER TABLE login_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE login_events FORCE ROW LEVEL SECURITY;
ALTER TABLE access_denied_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE access_denied_events FORCE ROW LEVEL SECURITY;
ALTER TABLE data_export_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE data_export_events FORCE ROW LEVEL SECURITY;
ALTER TABLE retention_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE retention_jobs FORCE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- 2. Schema Migrations & Reference Metadata Policies
-- ---------------------------------------------------------------------------
CREATE POLICY p_schema_migrations_admin_only ON schema_migrations
  FOR ALL USING (app_has_role('SYSTEM_ADMIN'))
  WITH CHECK (app_has_role('SYSTEM_ADMIN'));

CREATE POLICY p_roles_read_active ON roles
  FOR SELECT USING (app_is_active_user());

CREATE POLICY p_permissions_read_active ON permissions
  FOR SELECT USING (app_is_active_user());

CREATE POLICY p_role_permissions_read_active ON role_permissions
  FOR SELECT USING (app_is_active_user());

CREATE POLICY p_patient_categories_read_active ON patient_categories
  FOR SELECT USING (app_is_active_user());

CREATE POLICY p_risk_rule_sets_read_active ON risk_rule_sets
  FOR SELECT USING (app_is_active_user());

CREATE POLICY p_risk_rule_sets_admin_write ON risk_rule_sets
  FOR ALL USING (app_has_role('SYSTEM_ADMIN'))
  WITH CHECK (app_has_role('SYSTEM_ADMIN'));

-- ---------------------------------------------------------------------------
-- 3. Organization, PHC, Village, Users & Area Assignments
-- ---------------------------------------------------------------------------
CREATE POLICY p_organizations_select ON organizations
  FOR SELECT USING (app_can_access_organization(id));

CREATE POLICY p_organizations_admin_write ON organizations
  FOR ALL USING (app_has_role('SYSTEM_ADMIN'))
  WITH CHECK (app_has_role('SYSTEM_ADMIN'));

CREATE POLICY p_phcs_select ON phcs
  FOR SELECT USING (app_can_access_phc(id));

CREATE POLICY p_phcs_admin_write ON phcs
  FOR ALL USING (app_has_role('SYSTEM_ADMIN'))
  WITH CHECK (app_has_role('SYSTEM_ADMIN'));

CREATE POLICY p_villages_select ON villages
  FOR SELECT USING (app_can_access_village(id));

CREATE POLICY p_villages_supervisor_manage ON villages
  FOR INSERT WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_phc(phc_id))
  );

CREATE POLICY p_villages_supervisor_update ON villages
  FOR UPDATE USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_phc(phc_id))
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_phc(phc_id))
  );

CREATE POLICY p_users_select ON users
  FOR SELECT USING (
    id = app_current_user_id()
    OR app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_user_in_supervisor_org(id))
    OR (
      app_has_role('DOCTOR')
      AND EXISTS (
        SELECT 1
        FROM public.user_phc_assignments upa_self
        JOIN public.user_phc_assignments upa_target ON upa_target.phc_id = upa_self.phc_id
        WHERE upa_self.user_id = app_current_user_id()
          AND upa_self.is_active = true
          AND upa_target.user_id = users.id
          AND upa_target.is_active = true
      )
    )
  );

CREATE POLICY p_users_manage ON users
  FOR INSERT WITH CHECK (app_has_role('SYSTEM_ADMIN') OR app_has_role('SUPERVISOR'));

CREATE POLICY p_users_update ON users
  FOR UPDATE USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_user_in_supervisor_org(id))
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_user_in_supervisor_org(id))
  );

-- Role assignments: self-read allowed; ONLY SYSTEM_ADMIN can mutate (prevents self-escalation)
CREATE POLICY p_user_role_assignments_select ON user_role_assignments
  FOR SELECT USING (
    user_id = app_current_user_id()
    OR app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_user_in_supervisor_org(user_id))
  );

CREATE POLICY p_user_role_assignments_admin_write ON user_role_assignments
  FOR ALL USING (app_has_role('SYSTEM_ADMIN'))
  WITH CHECK (app_has_role('SYSTEM_ADMIN'));

CREATE POLICY p_user_phc_assignments_select ON user_phc_assignments
  FOR SELECT USING (
    user_id = app_current_user_id()
    OR app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_phc(phc_id))
  );

CREATE POLICY p_user_phc_assignments_write ON user_phc_assignments
  FOR ALL USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_phc(phc_id) AND user_id <> app_current_user_id())
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_phc(phc_id) AND user_id <> app_current_user_id())
  );

CREATE POLICY p_user_village_assignments_select ON user_village_assignments
  FOR SELECT USING (
    user_id = app_current_user_id()
    OR app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_village(village_id))
  );

CREATE POLICY p_user_village_assignments_write ON user_village_assignments
  FOR ALL USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_village(village_id) AND user_id <> app_current_user_id())
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_village(village_id) AND user_id <> app_current_user_id())
  );

CREATE POLICY p_asha_profiles_select ON asha_worker_profiles
  FOR SELECT USING (
    user_id = app_current_user_id()
    OR app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_phc(primary_phc_id))
    OR (app_has_role('DOCTOR') AND app_can_access_phc(primary_phc_id))
  );

CREATE POLICY p_asha_profiles_manage ON asha_worker_profiles
  FOR ALL USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_phc(primary_phc_id))
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_phc(primary_phc_id))
  );

CREATE POLICY p_doctor_profiles_select ON doctor_profiles
  FOR SELECT USING (
    user_id = app_current_user_id()
    OR app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_phc(primary_phc_id))
  );

CREATE POLICY p_doctor_profiles_admin_write ON doctor_profiles
  FOR ALL USING (app_has_role('SYSTEM_ADMIN'))
  WITH CHECK (app_has_role('SYSTEM_ADMIN'));

CREATE POLICY p_supervisor_profiles_select ON supervisor_profiles
  FOR SELECT USING (
    user_id = app_current_user_id()
    OR app_has_role('SYSTEM_ADMIN')
  );

CREATE POLICY p_supervisor_profiles_admin_write ON supervisor_profiles
  FOR ALL USING (app_has_role('SYSTEM_ADMIN'))
  WITH CHECK (app_has_role('SYSTEM_ADMIN'));

-- ---------------------------------------------------------------------------
-- 4. Households & Patients (Restricted from unrestricted Supervisor browsing)
-- ---------------------------------------------------------------------------
CREATE POLICY p_households_select ON households
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR (
      (app_has_role('ASHA_WORKER') OR app_has_role('DOCTOR'))
      AND app_can_access_village(village_id)
    )
  );

CREATE POLICY p_households_asha_insert ON households
  FOR INSERT WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (
      app_has_role('ASHA_WORKER')
      AND app_can_access_village(village_id)
      AND created_by = app_current_user_id()
    )
  );

CREATE POLICY p_households_asha_update ON households
  FOR UPDATE USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('ASHA_WORKER') AND app_can_access_village(village_id))
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('ASHA_WORKER') AND app_can_access_village(village_id))
  );

CREATE POLICY p_household_members_select ON household_members
  FOR SELECT USING (app_can_access_patient_clinical(id));

CREATE POLICY p_household_members_asha_insert ON household_members
  FOR INSERT WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (
      app_has_role('ASHA_WORKER')
      AND app_can_access_village(village_id)
      AND created_by = app_current_user_id()
    )
  );

CREATE POLICY p_household_members_asha_update ON household_members
  FOR UPDATE USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('ASHA_WORKER') AND app_can_access_village(village_id))
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('ASHA_WORKER') AND app_can_access_village(village_id))
  );

CREATE POLICY p_patient_cat_assign_select ON patient_category_assignments
  FOR SELECT USING (app_can_access_patient_clinical(patient_id));

CREATE POLICY p_patient_cat_assign_write ON patient_category_assignments
  FOR ALL USING (
    app_has_role('SYSTEM_ADMIN')
    OR ((app_has_role('ASHA_WORKER') OR app_has_role('DOCTOR')) AND app_can_access_patient_clinical(patient_id))
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR ((app_has_role('ASHA_WORKER') OR app_has_role('DOCTOR')) AND app_can_access_patient_clinical(patient_id))
  );

CREATE POLICY p_patient_consents_select ON patient_consents
  FOR SELECT USING (app_can_access_patient_clinical(patient_id));

CREATE POLICY p_patient_consents_write ON patient_consents
  FOR INSERT WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (
      (app_has_role('ASHA_WORKER') OR app_has_role('DOCTOR'))
      AND app_can_access_patient_clinical(patient_id)
      AND captured_by = app_current_user_id()
    )
  );

CREATE POLICY p_patient_access_events_insert ON patient_record_access_events
  FOR INSERT WITH CHECK (
    app_is_active_user() AND actor_user_id = app_current_user_id()
  );

CREATE POLICY p_patient_access_events_select ON patient_record_access_events
  FOR SELECT USING (app_has_role('SYSTEM_ADMIN'));

-- ---------------------------------------------------------------------------
-- 5. Append-Only Screening Visits, Vitals, Symptoms, Notes & Risk Evaluations
-- ---------------------------------------------------------------------------
CREATE POLICY p_health_visits_select ON health_visits
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR (
      (app_has_role('ASHA_WORKER') OR app_has_role('DOCTOR'))
      AND app_can_access_village(village_id)
    )
  );

CREATE POLICY p_health_visits_asha_insert ON health_visits
  FOR INSERT WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (
      app_has_role('ASHA_WORKER')
      AND app_can_access_village(village_id)
      AND asha_worker_id = app_current_user_id()
    )
  );

CREATE POLICY p_visit_vitals_select ON visit_vitals
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.health_visits hv
      WHERE hv.id = visit_vitals.visit_id
        AND (
          app_has_role('SYSTEM_ADMIN')
          OR ((app_has_role('ASHA_WORKER') OR app_has_role('DOCTOR')) AND app_can_access_village(hv.village_id))
        )
    )
  );

CREATE POLICY p_visit_vitals_insert ON visit_vitals
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.health_visits hv
      WHERE hv.id = visit_vitals.visit_id
        AND (
          app_has_role('SYSTEM_ADMIN')
          OR (app_has_role('ASHA_WORKER') AND app_can_access_village(hv.village_id) AND hv.asha_worker_id = app_current_user_id())
        )
    )
  );

CREATE POLICY p_visit_symptoms_select ON visit_symptoms
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.health_visits hv
      WHERE hv.id = visit_symptoms.visit_id
        AND (
          app_has_role('SYSTEM_ADMIN')
          OR ((app_has_role('ASHA_WORKER') OR app_has_role('DOCTOR')) AND app_can_access_village(hv.village_id))
        )
    )
  );

CREATE POLICY p_visit_symptoms_insert ON visit_symptoms
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.health_visits hv
      WHERE hv.id = visit_symptoms.visit_id
        AND (
          app_has_role('SYSTEM_ADMIN')
          OR (app_has_role('ASHA_WORKER') AND app_can_access_village(hv.village_id) AND hv.asha_worker_id = app_current_user_id())
        )
    )
  );

CREATE POLICY p_visit_categories_select ON visit_screening_categories
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.health_visits hv
      WHERE hv.id = visit_screening_categories.visit_id
        AND (
          app_has_role('SYSTEM_ADMIN')
          OR ((app_has_role('ASHA_WORKER') OR app_has_role('DOCTOR')) AND app_can_access_village(hv.village_id))
        )
    )
  );

CREATE POLICY p_visit_categories_insert ON visit_screening_categories
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.health_visits hv
      WHERE hv.id = visit_screening_categories.visit_id
        AND (
          app_has_role('SYSTEM_ADMIN')
          OR (app_has_role('ASHA_WORKER') AND app_can_access_village(hv.village_id) AND hv.asha_worker_id = app_current_user_id())
        )
    )
  );

CREATE POLICY p_visit_notes_select ON visit_notes
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.health_visits hv
      WHERE hv.id = visit_notes.visit_id
        AND (
          app_has_role('SYSTEM_ADMIN')
          OR ((app_has_role('ASHA_WORKER') OR app_has_role('DOCTOR')) AND app_can_access_village(hv.village_id))
        )
    )
  );

CREATE POLICY p_visit_notes_insert ON visit_notes
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.health_visits hv
      WHERE hv.id = visit_notes.visit_id
        AND (
          app_has_role('SYSTEM_ADMIN')
          OR (
            app_has_role('ASHA_WORKER')
            AND app_can_access_village(hv.village_id)
            AND author_user_id = app_current_user_id()
          )
        )
    )
  );

CREATE POLICY p_risk_evaluations_select ON risk_evaluations
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR ((app_has_role('ASHA_WORKER') OR app_has_role('DOCTOR')) AND app_can_access_village(village_id))
  );

CREATE POLICY p_risk_evaluations_insert ON risk_evaluations
  FOR INSERT WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR ((app_has_role('ASHA_WORKER') OR app_has_role('DOCTOR')) AND app_can_access_village(village_id))
  );

CREATE POLICY p_risk_evaluations_doctor_review ON risk_evaluations
  FOR UPDATE USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('DOCTOR') AND app_can_access_village(village_id))
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('DOCTOR') AND app_can_access_village(village_id))
  );

CREATE POLICY p_risk_eval_reasons_select ON risk_evaluation_reasons
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.risk_evaluations re
      WHERE re.id = risk_evaluation_reasons.risk_evaluation_id
        AND (
          app_has_role('SYSTEM_ADMIN')
          OR ((app_has_role('ASHA_WORKER') OR app_has_role('DOCTOR')) AND app_can_access_village(re.village_id))
        )
    )
  );

CREATE POLICY p_risk_eval_reasons_insert ON risk_evaluation_reasons
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.risk_evaluations re
      WHERE re.id = risk_evaluation_reasons.risk_evaluation_id
        AND (
          app_has_role('SYSTEM_ADMIN')
          OR ((app_has_role('ASHA_WORKER') OR app_has_role('DOCTOR')) AND app_can_access_village(re.village_id))
        )
    )
  );

-- ---------------------------------------------------------------------------
-- 6. Referrals, Doctor Notes/Advice, Follow-Ups & Assignments
-- ---------------------------------------------------------------------------
CREATE POLICY p_referrals_select ON referrals
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('DOCTOR') AND app_can_access_phc(assigned_phc_id))
    OR (app_has_role('ASHA_WORKER') AND app_can_access_village(village_id))
  );

CREATE POLICY p_referrals_insert ON referrals
  FOR INSERT WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (
      (app_has_role('ASHA_WORKER') OR app_has_role('DOCTOR'))
      AND app_can_access_village(village_id)
      AND created_by = app_current_user_id()
    )
  );

CREATE POLICY p_referrals_doctor_update ON referrals
  FOR UPDATE USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('DOCTOR') AND app_can_access_phc(assigned_phc_id))
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('DOCTOR') AND app_can_access_phc(assigned_phc_id))
  );

CREATE POLICY p_referral_history_select ON referral_status_history
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.referrals r
      WHERE r.id = referral_status_history.referral_id
        AND (
          app_has_role('SYSTEM_ADMIN')
          OR (app_has_role('DOCTOR') AND app_can_access_phc(r.assigned_phc_id))
          OR (app_has_role('ASHA_WORKER') AND app_can_access_village(r.village_id))
        )
    )
  );

CREATE POLICY p_referral_history_insert ON referral_status_history
  FOR INSERT WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (
      app_has_role('DOCTOR')
      AND changed_by = app_current_user_id()
      AND EXISTS (
        SELECT 1 FROM public.referrals r
        WHERE r.id = referral_status_history.referral_id
          AND app_can_access_phc(r.assigned_phc_id)
      )
    )
  );

CREATE POLICY p_doctor_notes_select ON doctor_notes
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('DOCTOR') AND app_can_access_patient_clinical(patient_id))
  );

CREATE POLICY p_doctor_notes_write ON doctor_notes
  FOR ALL USING (
    app_has_role('SYSTEM_ADMIN')
    OR (
      app_has_role('DOCTOR')
      AND doctor_user_id = app_current_user_id()
      AND app_can_access_patient_clinical(patient_id)
    )
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (
      app_has_role('DOCTOR')
      AND doctor_user_id = app_current_user_id()
      AND app_can_access_patient_clinical(patient_id)
    )
  );

CREATE POLICY p_doctor_advice_select ON doctor_advice
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('DOCTOR') AND app_can_access_patient_clinical(patient_id))
    OR (app_has_role('ASHA_WORKER') AND target_asha_user_id = app_current_user_id())
  );

CREATE POLICY p_doctor_advice_doctor_write ON doctor_advice
  FOR INSERT WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (
      app_has_role('DOCTOR')
      AND doctor_user_id = app_current_user_id()
      AND app_can_access_patient_clinical(patient_id)
    )
  );

CREATE POLICY p_doctor_advice_asha_ack ON doctor_advice
  FOR UPDATE USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('ASHA_WORKER') AND target_asha_user_id = app_current_user_id())
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('ASHA_WORKER') AND target_asha_user_id = app_current_user_id())
  );

CREATE POLICY p_follow_ups_select ON follow_ups
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('ASHA_WORKER') AND assigned_asha_id = app_current_user_id())
    OR (app_has_role('DOCTOR') AND app_can_access_patient_clinical(patient_id))
  );

CREATE POLICY p_follow_ups_write ON follow_ups
  FOR ALL USING (
    app_has_role('SYSTEM_ADMIN')
    OR ((app_has_role('ASHA_WORKER') OR app_has_role('DOCTOR')) AND app_can_access_patient_clinical(patient_id))
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR ((app_has_role('ASHA_WORKER') OR app_has_role('DOCTOR')) AND app_can_access_patient_clinical(patient_id))
  );

CREATE POLICY p_follow_up_history_select ON follow_up_history
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.follow_ups f
      WHERE f.id = follow_up_history.follow_up_id
        AND (
          app_has_role('SYSTEM_ADMIN')
          OR (app_has_role('ASHA_WORKER') AND f.assigned_asha_id = app_current_user_id())
          OR (app_has_role('DOCTOR') AND app_can_access_patient_clinical(f.patient_id))
        )
    )
  );

CREATE POLICY p_follow_up_history_insert ON follow_up_history
  FOR INSERT WITH CHECK (
    app_is_active_user() AND changed_by = app_current_user_id()
  );

CREATE POLICY p_doc_village_assign_select ON doctor_village_assignments
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_village(village_id))
    OR (app_has_role('DOCTOR') AND (doctor_user_id = app_current_user_id() OR app_can_access_phc(phc_id)))
  );

CREATE POLICY p_doc_village_assign_write ON doctor_village_assignments
  FOR ALL USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_village(village_id))
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_village(village_id))
  );

CREATE POLICY p_doc_camp_assign_select ON doctor_camp_assignments
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_village(village_id))
    OR (app_has_role('DOCTOR') AND (doctor_user_id = app_current_user_id() OR app_can_access_phc(phc_id)))
  );

CREATE POLICY p_doc_camp_assign_write ON doctor_camp_assignments
  FOR ALL USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_village(village_id))
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_village(village_id))
  );

CREATE POLICY p_indiv_visit_req_select ON individual_doctor_visit_requests
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_village(village_id))
    OR (app_has_role('DOCTOR') AND (assigned_doctor_id = app_current_user_id() OR app_can_access_village(village_id)))
  );

CREATE POLICY p_indiv_visit_req_write ON individual_doctor_visit_requests
  FOR ALL USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_village(village_id))
    OR (app_has_role('DOCTOR') AND app_can_access_village(village_id))
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_village(village_id))
    OR (app_has_role('DOCTOR') AND app_can_access_village(village_id))
  );

-- ---------------------------------------------------------------------------
-- 7. Supervisor Operations, Advisories, Notifications & Analytics
-- ---------------------------------------------------------------------------
CREATE POLICY p_outbreak_analyses_select ON outbreak_analyses
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR ((app_has_role('SUPERVISOR') OR app_has_role('DOCTOR')) AND app_can_access_village(village_id))
  );

CREATE POLICY p_outbreak_analyses_write ON outbreak_analyses
  FOR ALL USING (
    app_has_role('SYSTEM_ADMIN')
    OR ((app_has_role('SUPERVISOR') OR app_has_role('DOCTOR')) AND app_can_access_village(village_id))
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR ((app_has_role('SUPERVISOR') OR app_has_role('DOCTOR')) AND app_can_access_village(village_id))
  );

CREATE POLICY p_outbreak_signals_select ON outbreak_analysis_signals
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.outbreak_analyses oa
      WHERE oa.id = outbreak_analysis_signals.outbreak_analysis_id
        AND (
          app_has_role('SYSTEM_ADMIN')
          OR ((app_has_role('SUPERVISOR') OR app_has_role('DOCTOR')) AND app_can_access_village(oa.village_id))
        )
    )
  );

CREATE POLICY p_outbreak_signals_admin ON outbreak_analysis_signals
  FOR ALL USING (app_has_role('SYSTEM_ADMIN'))
  WITH CHECK (app_has_role('SYSTEM_ADMIN'));

CREATE POLICY p_response_tasks_select ON response_tasks
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_village(village_id))
    OR (owner_user_id = app_current_user_id())
  );

CREATE POLICY p_response_tasks_write ON response_tasks
  FOR ALL USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_village(village_id))
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_village(village_id))
  );

CREATE POLICY p_response_task_history_select ON response_task_history
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.response_tasks rt
      WHERE rt.id = response_task_history.task_id
        AND (
          app_has_role('SYSTEM_ADMIN')
          OR (app_has_role('SUPERVISOR') AND app_can_access_village(rt.village_id))
          OR rt.owner_user_id = app_current_user_id()
        )
    )
  );

CREATE POLICY p_response_task_history_insert ON response_task_history
  FOR INSERT WITH CHECK (
    app_is_active_user() AND changed_by = app_current_user_id()
  );

CREATE POLICY p_coverage_targets_select ON village_coverage_targets
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR ((app_has_role('SUPERVISOR') OR app_has_role('DOCTOR') OR app_has_role('ASHA_WORKER')) AND app_can_access_village(village_id))
  );

CREATE POLICY p_coverage_targets_write ON village_coverage_targets
  FOR ALL USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_village(village_id))
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_can_access_village(village_id))
  );

CREATE POLICY p_coverage_snapshots_select ON village_coverage_snapshots
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR ((app_has_role('SUPERVISOR') OR app_has_role('DOCTOR') OR app_has_role('ASHA_WORKER')) AND app_can_access_village(village_id))
  );

CREATE POLICY p_coverage_snapshots_admin ON village_coverage_snapshots
  FOR ALL USING (app_has_role('SYSTEM_ADMIN'))
  WITH CHECK (app_has_role('SYSTEM_ADMIN'));

CREATE POLICY p_advisories_select ON advisories
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR published_by = app_current_user_id()
    OR (app_has_role('SUPERVISOR') AND app_user_in_supervisor_org(published_by))
    OR EXISTS (
      SELECT 1 FROM public.advisory_delivery_status ads
      WHERE ads.advisory_id = advisories.id
        AND ads.recipient_user_id = app_current_user_id()
    )
  );

CREATE POLICY p_advisories_write ON advisories
  FOR ALL USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND published_by = app_current_user_id())
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND published_by = app_current_user_id())
  );

CREATE POLICY p_advisory_targets_select ON advisory_targets
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.advisories a
      WHERE a.id = advisory_targets.advisory_id
        AND (
          app_has_role('SYSTEM_ADMIN')
          OR a.published_by = app_current_user_id()
          OR (app_has_role('SUPERVISOR') AND app_user_in_supervisor_org(a.published_by))
        )
    )
  );

CREATE POLICY p_advisory_targets_write ON advisory_targets
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.advisories a
      WHERE a.id = advisory_targets.advisory_id
        AND (app_has_role('SYSTEM_ADMIN') OR (app_has_role('SUPERVISOR') AND a.published_by = app_current_user_id()))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.advisories a
      WHERE a.id = advisory_targets.advisory_id
        AND (app_has_role('SYSTEM_ADMIN') OR (app_has_role('SUPERVISOR') AND a.published_by = app_current_user_id()))
    )
  );

CREATE POLICY p_advisory_delivery_select ON advisory_delivery_status
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR recipient_user_id = app_current_user_id()
    OR (app_has_role('SUPERVISOR') AND app_user_in_supervisor_org(recipient_user_id))
  );

CREATE POLICY p_advisory_delivery_update ON advisory_delivery_status
  FOR UPDATE USING (
    app_has_role('SYSTEM_ADMIN') OR recipient_user_id = app_current_user_id()
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN') OR recipient_user_id = app_current_user_id()
  );

CREATE POLICY p_notifications_select ON notifications
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN') OR recipient_user_id = app_current_user_id()
  );

CREATE POLICY p_notifications_admin_insert ON notifications
  FOR INSERT WITH CHECK (app_has_role('SYSTEM_ADMIN') OR app_has_role('SUPERVISOR'));

CREATE POLICY p_notification_delivery_select ON notification_delivery_status
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.notifications n
      WHERE n.id = notification_delivery_status.notification_id
        AND (app_has_role('SYSTEM_ADMIN') OR n.recipient_user_id = app_current_user_id())
    )
  );

CREATE POLICY p_notification_delivery_update ON notification_delivery_status
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.notifications n
      WHERE n.id = notification_delivery_status.notification_id
        AND (app_has_role('SYSTEM_ADMIN') OR n.recipient_user_id = app_current_user_id())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.notifications n
      WHERE n.id = notification_delivery_status.notification_id
        AND (app_has_role('SYSTEM_ADMIN') OR n.recipient_user_id = app_current_user_id())
    )
  );

CREATE POLICY p_village_agg_reports_select ON village_aggregate_reports
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR (
      (app_has_role('SUPERVISOR') OR app_has_role('DOCTOR'))
      AND (
        (village_id IS NOT NULL AND app_can_access_village(village_id))
        OR (phc_id IS NOT NULL AND app_can_access_phc(phc_id))
      )
    )
  );

CREATE POLICY p_village_agg_reports_write ON village_aggregate_reports
  FOR ALL USING (
    app_has_role('SYSTEM_ADMIN')
    OR (
      (app_has_role('SUPERVISOR') OR app_has_role('DOCTOR'))
      AND (
        (village_id IS NOT NULL AND app_can_access_village(village_id))
        OR (phc_id IS NOT NULL AND app_can_access_phc(phc_id))
      )
    )
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (
      (app_has_role('SUPERVISOR') OR app_has_role('DOCTOR'))
      AND (
        (village_id IS NOT NULL AND app_can_access_village(village_id))
        OR (phc_id IS NOT NULL AND app_can_access_phc(phc_id))
      )
    )
  );

CREATE POLICY p_report_jobs_select ON report_jobs
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN') OR requested_by = app_current_user_id()
  );

CREATE POLICY p_report_jobs_insert ON report_jobs
  FOR INSERT WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR ((app_has_role('SUPERVISOR') OR app_has_role('DOCTOR')) AND requested_by = app_current_user_id())
  );

CREATE POLICY p_report_job_status_select ON report_job_status
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.report_jobs rj
      WHERE rj.id = report_job_status.report_job_id
        AND (app_has_role('SYSTEM_ADMIN') OR rj.requested_by = app_current_user_id())
    )
  );

-- ---------------------------------------------------------------------------
-- 8. Sync, Audit, Security & Retention Tables
-- ---------------------------------------------------------------------------
CREATE POLICY p_sync_device_select ON sync_device_registry
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR assigned_user_id = app_current_user_id()
    OR (app_has_role('SUPERVISOR') AND app_user_in_supervisor_org(assigned_user_id))
  );

CREATE POLICY p_sync_device_write ON sync_device_registry
  FOR ALL USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_user_in_supervisor_org(assigned_user_id))
  )
  WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_user_in_supervisor_org(assigned_user_id))
  );

CREATE POLICY p_sync_batches_select ON sync_batches
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR user_id = app_current_user_id()
    OR (app_has_role('SUPERVISOR') AND app_user_in_supervisor_org(user_id))
  );

CREATE POLICY p_sync_batches_insert ON sync_batches
  FOR INSERT WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('ASHA_WORKER') AND user_id = app_current_user_id())
  );

CREATE POLICY p_sync_items_select ON sync_items
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR user_id = app_current_user_id()
    OR (app_has_role('SUPERVISOR') AND app_user_in_supervisor_org(user_id))
  );

CREATE POLICY p_sync_items_insert ON sync_items
  FOR INSERT WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('ASHA_WORKER') AND user_id = app_current_user_id())
  );

CREATE POLICY p_sync_conflicts_select ON sync_conflicts
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.sync_items si
      WHERE si.id = sync_conflicts.sync_item_id
        AND (
          app_has_role('SYSTEM_ADMIN')
          OR si.user_id = app_current_user_id()
          OR (app_has_role('SUPERVISOR') AND app_user_in_supervisor_org(si.user_id))
        )
    )
  );

CREATE POLICY p_sync_conflicts_resolve ON sync_conflicts
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.sync_items si
      WHERE si.id = sync_conflicts.sync_item_id
        AND (
          app_has_role('SYSTEM_ADMIN')
          OR (app_has_role('SUPERVISOR') AND app_user_in_supervisor_org(si.user_id))
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.sync_items si
      WHERE si.id = sync_conflicts.sync_item_id
        AND (
          app_has_role('SYSTEM_ADMIN')
          OR (app_has_role('SUPERVISOR') AND app_user_in_supervisor_org(si.user_id))
        )
    )
  );

CREATE POLICY p_sync_errors_select ON sync_error_events
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR user_id = app_current_user_id()
    OR (app_has_role('SUPERVISOR') AND user_id IS NOT NULL AND app_user_in_supervisor_org(user_id))
  );

-- Audit/Security logs: append-only insert for active actor; read restricted to admin/org supervisor
CREATE POLICY p_audit_events_insert ON audit_events
  FOR INSERT WITH CHECK (
    app_is_active_user() AND (actor_user_id IS NULL OR actor_user_id = app_current_user_id())
  );

CREATE POLICY p_audit_events_select ON audit_events
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND actor_user_id IS NOT NULL AND app_user_in_supervisor_org(actor_user_id))
  );

CREATE POLICY p_security_events_insert ON security_events
  FOR INSERT WITH CHECK (app_is_active_user() OR app_has_role('SYSTEM_ADMIN'));

CREATE POLICY p_security_events_select ON security_events
  FOR SELECT USING (app_has_role('SYSTEM_ADMIN'));

CREATE POLICY p_login_events_insert ON login_events
  FOR INSERT WITH CHECK (app_is_active_user() OR app_has_role('SYSTEM_ADMIN'));

CREATE POLICY p_login_events_select ON login_events
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR user_id = app_current_user_id()
  );

CREATE POLICY p_access_denied_events_insert ON access_denied_events
  FOR INSERT WITH CHECK (app_is_active_user() OR app_has_role('SYSTEM_ADMIN'));

CREATE POLICY p_access_denied_events_select ON access_denied_events
  FOR SELECT USING (app_has_role('SYSTEM_ADMIN'));

CREATE POLICY p_data_export_events_insert ON data_export_events
  FOR INSERT WITH CHECK (
    app_is_active_user() AND actor_user_id = app_current_user_id()
  );

CREATE POLICY p_data_export_events_select ON data_export_events
  FOR SELECT USING (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_user_in_supervisor_org(actor_user_id))
  );

CREATE POLICY p_retention_jobs_admin_only ON retention_jobs
  FOR ALL USING (app_has_role('SYSTEM_ADMIN'))
  WITH CHECK (app_has_role('SYSTEM_ADMIN'));

INSERT INTO schema_migrations (version, description)
VALUES ('0010', 'Enable and force RLS across all tables with role and area scope policies')
ON CONFLICT (version) DO NOTHING;

COMMIT;
