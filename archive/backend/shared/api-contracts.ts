/**
 * shared/api-contracts.ts
 * ---------------------------------------------------------------------------
 * Single source of truth for every type and validation schema that crosses
 * the wire between `mobile/`, `web/`, `ai-api/` and `sync-api/`.
 *
 * This file is mirrored to `sync-api/src/shared/api-contracts.ts` so that the
 * TypeScript build (rootDir: ./src) compiles cleanly. Keep both copies equal.
 * ---------------------------------------------------------------------------
 */
import { z } from 'zod';

/* ==========================================================================
 * 1. Enumerations
 * ========================================================================== */

export const ROLES = ['asha', 'anm', 'doctor', 'supervisor'] as const;
export type Role = (typeof ROLES)[number];
export const roleSchema = z.enum(ROLES);

export const RISK_LEVELS = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
export type RiskLevel = (typeof RISK_LEVELS)[number];
export const riskLevelSchema = z.enum(RISK_LEVELS);

export const REFERRAL_STATUSES = ['NONE', 'PENDING', 'ACCEPTED', 'COMPLETED', 'REJECTED'] as const;
export type ReferralStatus = (typeof REFERRAL_STATUSES)[number];
export const referralStatusSchema = z.enum(REFERRAL_STATUSES);

export const ALERT_STATUSES = ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'] as const;
export type AlertStatus = (typeof ALERT_STATUSES)[number];
export const alertStatusSchema = z.enum(ALERT_STATUSES);

export const SEXES = ['male', 'female', 'other'] as const;
export type Sex = (typeof SEXES)[number];
export const sexSchema = z.enum(SEXES);

export const VISIT_TYPES = ['home_visit', 'clinic_visit', 'follow_up', 'immunization', 'clinical_note'] as const;
export type VisitType = (typeof VISIT_TYPES)[number];
export const visitTypeSchema = z.enum(VISIT_TYPES);

export const SYNC_ENTITIES = ['family', 'patient', 'visit'] as const;
export type SyncEntity = (typeof SYNC_ENTITIES)[number];

/* ==========================================================================
 * 2. Identifier + primitive schemas
 * ========================================================================== */

/** Canonical RFC-4122 UUID. Client-generated record ids must be UUIDs. */
export const uuidSchema = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i, 'Must be a valid UUID v4');

/** Seeded demo ids, e.g. `phc-rampur`, `village-sonapur`, `demo-asha`. */
export const DEMO_ID_PATTERN = /^(demo|phc|village|family|patient|visit|alert|user|report|note)-[a-z0-9-]+$/;

/**
 * Record id accepted on the wire: a real UUID **or** a seeded demo id.
 * Anything else (spaces, `../`, 200-char junk) is rejected.
 */
export const recordIdSchema = z
  .string()
  .min(1)
  .max(64)
  .refine((v) => uuidSchema.safeParse(v).success || DEMO_ID_PATTERN.test(v), {
    message: 'Must be a UUID or a seeded demo id (e.g. village-rampur)',
  });

/** ISO-8601 timestamp with an explicit offset (`2026-01-31T10:00:00.000Z`). */
export const isoDateTimeSchema = z.string().datetime({ offset: true });

export const idempotencyKeySchema = z.string().min(8).max(128);

export const phoneSchema = z
  .string()
  .max(20)
  .regex(/^[0-9+\-\s()]*$/, 'Phone may only contain digits, spaces, +, - and ()');

/* ==========================================================================
 * 3. Domain interfaces
 * ========================================================================== */

export interface Phc {
  id: string;
  name: string;
  district: string;
  state: string;
  created_at: string;
  updated_at: string;
}

export interface Village {
  id: string;
  phc_id: string;
  name: string;
  population: number;
  block: string;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: string;
  full_name: string;
  role: Role;
  is_active: boolean;
  village_id: string | null;
  phc_id: string | null;
  phone: string | null;
  email: string | null;
  created_at: string;
  updated_at: string;
}

export interface Family {
  id: string;
  village_id: string;
  head_name: string;
  address: string | null;
  phone: string | null;
  house_type: 'pucca' | 'semi_pucca' | 'kutcha' | null;
  toilet: boolean | null;
  drinking_water: 'tap' | 'well' | 'handpump' | 'other' | null;
  member_count: number | null;
  created_at: string;
  updated_at: string;
  deleted: boolean;
}

export interface Vitals {
  spo2?: number;
  temp_c?: number;
  systolic_bp?: number;
  diastolic_bp?: number;
  pulse?: number;
  respiratory_rate?: number;
  weight_kg?: number;
  height_cm?: number;
}

export interface ClinicalNote {
  id: string;
  patient_id: string;
  author_id: string;
  author_name: string;
  note: string;
  created_at: string;
}

export interface Patient {
  id: string;
  family_id: string;
  village_id: string;
  name: string;
  age_years: number;
  sex: Sex;
  phone: string | null;
  is_pregnant: boolean;
  chronic_conditions: string[];
  risk_level: RiskLevel;
  risk_reasons: string[];
  referral_status: ReferralStatus;
  clinical_notes: ClinicalNote[];
  last_visit_at: string | null;
  created_at: string;
  updated_at: string;
  deleted: boolean;
}

export interface Visit {
  id: string;
  patient_id: string;
  village_id: string;
  worker_id: string;
  visit_type: VisitType;
  visit_date: string;
  vitals: Vitals;
  symptoms: string[];
  notes: string | null;
  risk_level: RiskLevel;
  risk_reasons: string[];
  referred: boolean;
  created_at: string;
  updated_at: string;
}

export interface Alert {
  id: string;
  patient_id: string;
  village_id: string;
  phc_id: string;
  risk_level: RiskLevel;
  rule_ids: string[];
  title: string;
  message: string;
  status: AlertStatus;
  acknowledged_by: string | null;
  resolved_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AiReport {
  id: string;
  village_id: string;
  phc_id: string;
  summary: string;
  risk_level: RiskLevel;
  recommendations: string[];
  payload: Record<string, unknown>;
  generated_at: string;
  created_at: string;
}

export interface SyncLogEntry {
  id: string;
  user_id: string;
  device_id: string | null;
  direction: 'push' | 'pull';
  accepted_count: number;
  failed_count: number;
  ip: string | null;
  created_at: string;
}

/* ==========================================================================
 * 4. Request schemas (all `.strict()` - unknown keys are rejected)
 * ========================================================================== */

export const vitalsSchema = z
  .object({
    spo2: z.number().min(0).max(100).optional(),
    temp_c: z.number().min(30).max(45).optional(),
    systolic_bp: z.number().min(40).max(300).optional(),
    diastolic_bp: z.number().min(20).max(200).optional(),
    pulse: z.number().min(20).max(250).optional(),
    respiratory_rate: z.number().min(5).max(80).optional(),
    weight_kg: z.number().min(0.5).max(300).optional(),
    height_cm: z.number().min(20).max(250).optional(),
  })
  .strict();

export const symptomsSchema = z.array(z.string().min(1).max(64)).max(30);

export const familyUpsertSchema = z
  .object({
    id: recordIdSchema,
    village_id: recordIdSchema,
    head_name: z.string().min(1).max(120),
    address: z.string().max(300).optional(),
    phone: phoneSchema.optional(),
    house_type: z.enum(['pucca', 'semi_pucca', 'kutcha']).optional(),
    toilet: z.boolean().optional(),
    drinking_water: z.enum(['tap', 'well', 'handpump', 'other']).optional(),
    member_count: z.number().int().min(1).max(50).optional(),
    client_updated_at: isoDateTimeSchema,
    idempotency_key: idempotencyKeySchema,
    deleted: z.boolean().optional(),
  })
  .strict();

export const patientUpsertSchema = z
  .object({
    id: recordIdSchema,
    family_id: recordIdSchema,
    village_id: recordIdSchema,
    name: z.string().min(1).max(120),
    age_years: z.number().int().min(0).max(120),
    sex: sexSchema,
    phone: phoneSchema.optional(),
    is_pregnant: z.boolean().optional(),
    chronic_conditions: z.array(z.string().min(1).max(64)).max(20).optional(),
    /** Client guess only. The server always recalculates this value. */
    risk_level: riskLevelSchema.optional(),
    referral_status: referralStatusSchema.optional(),
    client_updated_at: isoDateTimeSchema,
    idempotency_key: idempotencyKeySchema,
    deleted: z.boolean().optional(),
  })
  .strict();

export const visitUpsertSchema = z
  .object({
    id: recordIdSchema,
    patient_id: recordIdSchema,
    village_id: recordIdSchema,
    visit_type: visitTypeSchema,
    visit_date: isoDateTimeSchema,
    vitals: vitalsSchema.optional(),
    symptoms: symptomsSchema.optional(),
    notes: z.string().max(2000).optional(),
    /** Client guess only. The server always recalculates this value. */
    risk_level: riskLevelSchema.optional(),
    referred: z.boolean().optional(),
    client_updated_at: isoDateTimeSchema,
    idempotency_key: idempotencyKeySchema,
  })
  .strict();

export const MAX_SYNC_BATCH = 200;

export const syncPushSchema = z
  .object({
    device_id: z.string().min(1).max(128).optional(),
    records: z
      .object({
        // The total batch size (families + patients + visits) is capped at
        // MAX_SYNC_BATCH by the sync controller, which returns 413.
        families: z.array(familyUpsertSchema).default([]),
        patients: z.array(patientUpsertSchema).default([]),
        visits: z.array(visitUpsertSchema).default([]),
      })
      .strict(),
  })
  .strict();

export const syncPullQuerySchema = z
  .object({
    since: isoDateTimeSchema.optional(),
    limit: z.coerce.number().int().min(1).max(MAX_SYNC_BATCH).default(MAX_SYNC_BATCH),
  })
  .strict();

export const referralStatusPatchSchema = z
  .object({
    referral_status: referralStatusSchema,
    note: z.string().max(500).optional(),
  })
  .strict();

export const clinicalNoteSchema = z
  .object({
    note: z.string().min(1).max(2000),
  })
  .strict();

export const alertPatchSchema = z
  .object({
    status: alertStatusSchema,
    note: z.string().max(500).optional(),
  })
  .strict();

export const patientListQuerySchema = z
  .object({
    village_id: recordIdSchema.optional(),
    risk_level: riskLevelSchema.optional(),
    referral_status: referralStatusSchema.optional(),
    q: z.string().max(120).optional(),
    limit: z.coerce.number().int().min(1).max(200).default(100),
    offset: z.coerce.number().int().min(0).max(100000).default(0),
  })
  .strict();

export const alertListQuerySchema = z
  .object({
    status: alertStatusSchema.optional(),
    risk_level: riskLevelSchema.optional(),
    village_id: recordIdSchema.optional(),
    limit: z.coerce.number().int().min(1).max(200).default(100),
  })
  .strict();

export const aiAnalyzeSchema = z
  .object({
    village_id: recordIdSchema,
    patient_id: recordIdSchema.optional(),
    symptoms: symptomsSchema.optional(),
    vitals: vitalsSchema.optional(),
    language: z.enum(['en', 'hi']).default('en'),
  })
  .strict();

export const aiReportQuerySchema = z
  .object({
    language: z.enum(['en', 'hi']).default('en'),
    refresh: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .optional()
      .transform((v) => v === true || v === 'true'),
  })
  .strict();

/* ==========================================================================
 * 5. Response contracts
 * ========================================================================== */

export type SyncPushRequest = z.infer<typeof syncPushSchema>;
export type SyncPullQuery = z.infer<typeof syncPullQuerySchema>;
export type FamilyUpsert = z.infer<typeof familyUpsertSchema>;
export type PatientUpsert = z.infer<typeof patientUpsertSchema>;
export type VisitUpsert = z.infer<typeof visitUpsertSchema>;
export type VitalsInput = z.infer<typeof vitalsSchema>;
export type AiAnalyzeRequest = z.infer<typeof aiAnalyzeSchema>;

export interface SyncFailure {
  id: string;
  entity: SyncEntity;
  code:
    | 'VALIDATION_FAILED'
    | 'STALE_WRITE'
    | 'MISSING_PARENT'
    | 'CROSS_VILLAGE'
    | 'CROSS_PHC'
    | 'NOT_FOUND'
    | 'INTERNAL_ERROR';
  message: string;
}

export interface SyncPushResponse {
  accepted_ids: string[];
  failed: SyncFailure[];
  server_time: string;
  applied: { families: number; patients: number; visits: number };
  alerts_created: number;
}

export interface SyncPullResponse {
  server_time: string;
  since: string;
  next_since: string;
  has_more: boolean;
  families: Family[];
  patients: Patient[];
  visits: Visit[];
  alerts: Alert[];
}

export interface DashboardKpis {
  total_patients: number;
  total_families: number;
  visits_last_7_days: number;
  high_risk_patients: number;
  critical_patients: number;
  open_alerts: number;
  pending_referrals: number;
  active_workers: number;
}

export interface OutbreakFlag {
  village_id: string;
  village_name: string;
  symptom: string;
  case_count: number;
  window_days: number;
  detected_at: string;
}

export interface DashboardOverview {
  scope: { role: Role; phc_id: string | null; village_id: string | null };
  generated_at: string;
  kpis: DashboardKpis;
  risk_counts: Record<RiskLevel, number>;
  outbreaks: OutbreakFlag[];
  recent_alerts: Alert[];
}

export interface VillageSummary extends Village {
  patient_count: number;
  high_risk_count: number;
  open_alerts: number;
}

export interface WorkerSummary {
  id: string;
  full_name: string;
  role: Role;
  is_active: boolean;
  village_id: string | null;
  phc_id: string | null;
  phone: string | null;
  visits_last_7_days: number;
}

export interface AiAnalyzeResponse {
  source: 'ai-service' | 'cache' | 'fallback';
  village_id: string;
  generated_at: string;
  summary: string;
  risk_level: RiskLevel;
  recommendations: string[];
  payload: Record<string, unknown>;
}

export interface HealthResponse {
  status: 'ok';
  mode: 'mock' | 'supabase';
  timestamp: string;
  uptime_seconds: number;
  version: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
    request_id?: string;
  };
}

/* ==========================================================================
 * 6. Risk engine contracts
 * ========================================================================== */

export type RiskOperator = 'lt' | 'lte' | 'gt' | 'gte' | 'eq' | 'neq' | 'includes' | 'in' | 'exists';

export interface RiskCondition {
  field: string;
  op: RiskOperator;
  value?: unknown;
}

export interface RiskRuleGroup {
  all?: RiskCondition[];
  any?: RiskCondition[];
}

export interface RiskRule {
  id: string;
  severity: RiskLevel;
  title: string;
  rationale: string;
  when: RiskRuleGroup;
}

export interface RiskRulesFile {
  version: string;
  description: string;
  levels: RiskLevel[];
  rules: RiskRule[];
}

export interface RiskEvaluation {
  level: RiskLevel;
  matched: Array<{ id: string; severity: RiskLevel; title: string; rationale: string }>;
}
