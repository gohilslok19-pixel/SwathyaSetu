export type UserRole = "DOCTOR" | "SUPERVISOR" | "ASHA_WORKER" | "SYSTEM_ADMIN";

export type AccountStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED" | "ARCHIVED";

export type RecordStatus = "ACTIVE" | "ARCHIVED" | "CORRECTED" | "VOIDED_CORRECTION";

export type RiskLevel = "NORMAL" | "WARNING" | "CRITICAL";

export type EvaluationSource = "LOCAL_DEVICE" | "SERVER";

export type ReferralStatus =
  | "NEW"
  | "REVIEWED"
  | "REFERRED"
  | "TREATED"
  | "NEEDS_FOLLOW_UP"
  | "CANCELLED"
  | "CLOSED";

export type AssignmentStatus = "PENDING" | "ASSIGNED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

export type PriorityLevel = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export type ResponseTaskType =
  | "DOCTOR_ASSIGNMENT"
  | "MEDICAL_CAMP"
  | "ADDITIONAL_SCREENING"
  | "PHC_ESCALATION"
  | "WATER_TESTING_REQUEST"
  | "HEALTH_RESOURCE_COORDINATION"
  | "CUSTOM_TASK";

export type ResponseTaskStatus = "NEW" | "ASSIGNED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

export type SyncItemStatus =
  | "PENDING"
  | "PROCESSING"
  | "ACCEPTED"
  | "REJECTED"
  | "CONFLICT"
  | "RETRYABLE_ERROR";

/**
 * Authenticated server-verified actor context passed into transactions and services.
 * Never accept these fields directly from an untrusted client request body.
 */
export interface ActorContext {
  userId: string;
  roles: readonly UserRole[];
  assignedPhcIds: readonly string[];
  assignedVillageIds: readonly string[];
  organizationId?: string;
  correlationId: string;
}

export interface PaginationParams {
  page: number;
  pageSize: number;
}

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface ApiSuccessEnvelope<T> {
  ok: true;
  data: T;
  correlationId: string;
  timestampUtc: string;
}

export interface ApiErrorEnvelope {
  ok: false;
  error: {
    code: string;
    message: string;
    retryable: boolean;
    fieldErrors?: Record<string, string>;
  };
  correlationId: string;
  timestampUtc: string;
}
