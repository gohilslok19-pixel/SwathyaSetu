export type UserRole = 'doctor' | 'supervisor' | 'asha';

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';
export type VillageStatus = 'NORMAL' | 'WARNING' | 'CRITICAL';
export type ReferralStatus = 'New' | 'Reviewed' | 'Referred' | 'Treated';
export type AlertStatus = 'Active' | 'Acknowledged' | 'Resolved';
export type SyncStatus = 'pending' | 'synced' | 'failed';

export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  village_id: string | null;
  phc_name: string;
  phone?: string;
}

export interface Family {
  id: string;
  village_id: string;
  head_name: string;
  ward: string;
  phone?: string;
  created_by: string;
  updated_at: string;
  sync_status?: SyncStatus;
}

export interface Patient {
  id: string;
  family_id: string;
  village_id: string;
  village_name?: string;
  full_name: string;
  age_years: number;
  age_months?: number;
  gender: 'F' | 'M' | 'O';
  is_pregnant: boolean;
  gestation_weeks?: number | null;
  risk_level: RiskLevel;
  referral_status: ReferralStatus;
  latest_reason?: string;
  asha_name?: string;
  last_visit_at?: string;
  created_at: string;
  updated_at: string;
  sync_status?: SyncStatus;
}

export interface Visit {
  id: string;
  patient_id: string;
  village_id: string;
  recorded_by: string;
  device_id: string;
  bp_systolic?: number | null;
  bp_diastolic?: number | null;
  blood_sugar_rbs?: number | null;
  temperature_f?: number | null;
  spo2?: number | null;
  hemoglobin?: number | null;
  respiratory_rate?: number | null;
  watery_stools_24h?: number | null;
  symptoms: string[];
  notes?: string;
  risk_level: RiskLevel;
  risk_reasons: string[];
  recorded_at: string;
  sync_status?: SyncStatus;
}

export interface DoctorNote {
  id: string;
  patient_id: string;
  author_name: string;
  author_role: UserRole;
  note: string;
  created_at: string;
}

export interface PatientDetail extends Patient {
  family?: Family;
  visits: Visit[];
  notes: DoctorNote[];
}

export interface VillageSummary {
  id: string;
  name: string;
  block_name: string;
  population: number;
  status: VillageStatus;
  active_signal: string;
  asha_name: string;
  device_id: string;
  last_sync_at: string;
  visits_this_week: number;
  high_risk_count: number;
}

export interface SymptomTrendPoint {
  date: string;
  label: string;
  diarrhoea: number;
  fever: number;
  respiratory: number;
}

export interface VillageDetail extends VillageSummary {
  kpis: {
    visits_7d: number;
    high_risk_active: number;
    pending_sync_devices: number;
  };
  symptom_trends: SymptomTrendPoint[];
  patients: Patient[];
}

export interface AlertItem {
  id: string;
  village_id: string;
  village_name: string;
  severity: 'WARNING' | 'CRITICAL';
  status: AlertStatus;
  title: string;
  reason: string;
  asha_name: string;
  device_id: string;
  assigned_to?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AiReport {
  village_id: string;
  village_name: string;
  status: VillageStatus;
  generated_at: string;
  model_used: string;
  summary: string;
  quantitative_rationale: string;
  observed_count_72h: number;
  baseline_daily_rate: number;
  affected_wards: string[];
  affected_cohorts: string;
  recommendations: string[];
  fallback_used?: boolean;
}

export interface WorkerSyncStatus {
  id: string;
  full_name: string;
  village_id: string;
  village_name: string;
  device_id: string;
  last_sync_at: string;
  pending_records: number;
  visits_this_week: number;
  sync_health: 'SYNCED' | 'PENDING' | 'OVERDUE';
}

export interface DashboardOverviewData {
  kpis: {
    villages_monitored: number;
    villages_active_pct: number;
    visits_this_week: number;
    visits_delta_pct: number;
    high_risk_patients: number;
    high_risk_pregnant: number;
    high_risk_child: number;
    active_critical_alerts: number;
    pending_sync_devices: number;
    overdue_sync_devices: number;
  };
  last_analysed_at: string;
  critical_alerts: AlertItem[];
  symptom_trends: SymptomTrendPoint[];
  villages: VillageSummary[];
  recent_referrals: Patient[];
  total_referrals: number;
}

export interface PaginatedPatientsData {
  items: Patient[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface SyncPushRequest {
  device_id: string;
  families: Family[];
  patients: Patient[];
  visits: Visit[];
}

export interface SyncPushResponseData {
  accepted_ids: string[];
  failed: Array<{ id: string; reason: string }>;
  server_time: string;
}

export interface SyncPullResponseData {
  families: Family[];
  patients: Patient[];
  visits: Visit[];
  next_cursor: string | null;
  server_time: string;
}
