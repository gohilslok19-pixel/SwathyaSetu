import type { DbTransaction } from "../connection/dbClient";
import type {
  CreateHouseholdInput,
  CreateHouseholdMemberInput,
  HouseholdMemberRecord,
  HouseholdRecord,
  RecordPatientConsentInput,
} from "../contracts/apiContracts";
import type { ActorContext, PaginatedResult, PaginationParams } from "../contracts/common";
import { ConflictError, NotFoundError } from "../errors/databaseErrors";
import { assertIsoUtcTimestamp, assertNonEmptyString, assertUuid, normalizePagination } from "../validation/commonValidators";
import {
  validateCreateHouseholdInput,
  validateCreateHouseholdMemberInput,
} from "../validation/domainValidators";
import type { PatientRepository } from "./interfaces";

interface HouseholdRow {
  [key: string]: unknown;
  id: string;
  village_id: string;
  client_generated_uuid: string | null;
  household_label: string;
  head_of_household_name: string;
  minimal_address: string | null;
  record_status: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

interface MemberRow {
  [key: string]: unknown;
  id: string;
  household_id: string;
  village_id: string;
  client_generated_uuid: string | null;
  full_name: string;
  date_of_birth: string | null;
  approx_age_years: number | null;
  gender: string;
  relation_to_head: string | null;
  record_status: string;
  duplicate_of_member_id: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}

function mapHousehold(row: HouseholdRow): HouseholdRecord {
  return {
    id: row.id,
    villageId: row.village_id,
    clientGeneratedUuid: row.client_generated_uuid,
    householdLabel: row.household_label,
    headOfHouseholdName: row.head_of_household_name,
    minimalAddress: row.minimal_address,
    recordStatus: row.record_status,
    createdBy: row.created_by,
    createdAtUtc: row.created_at,
    updatedAtUtc: row.updated_at,
  };
}

function mapMember(row: MemberRow): HouseholdMemberRecord {
  return {
    id: row.id,
    householdId: row.household_id,
    villageId: row.village_id,
    clientGeneratedUuid: row.client_generated_uuid,
    fullName: row.full_name,
    dateOfBirth: row.date_of_birth,
    approxAgeYears: row.approx_age_years,
    gender: row.gender,
    relationToHead: row.relation_to_head,
    recordStatus: row.record_status,
    duplicateOfMemberId: row.duplicate_of_member_id,
    version: row.version,
    createdAtUtc: row.created_at,
    updatedAtUtc: row.updated_at,
  };
}

export class PostgresPatientRepository implements PatientRepository {
  async createHousehold(
    tx: DbTransaction,
    actor: ActorContext,
    input: CreateHouseholdInput
  ): Promise<HouseholdRecord> {
    const clean = validateCreateHouseholdInput(input);
    if (clean.clientGeneratedUuid) {
      const existingRes = await tx.query<HouseholdRow>(
        `SELECT id, village_id, client_generated_uuid, household_label,
                head_of_household_name, minimal_address, record_status,
                created_by, created_at, updated_at
         FROM households
         WHERE id = $1 OR client_generated_uuid = $1
         LIMIT 1`,
        [clean.clientGeneratedUuid]
      );
      if (existingRes.rows[0]) {
        return mapHousehold(existingRes.rows[0]);
      }
    }

    const res = await tx.query<HouseholdRow>(
      `INSERT INTO households (
         id, village_id, client_generated_uuid, household_label,
         head_of_household_name, minimal_address, created_by
       )
       VALUES (COALESCE($7::uuid, gen_random_uuid()), $1, $2, $3, $4, $5, $6)
       RETURNING id, village_id, client_generated_uuid, household_label,
                 head_of_household_name, minimal_address, record_status,
                 created_by, created_at, updated_at`,
      [
        clean.villageId,
        clean.clientGeneratedUuid ?? null,
        clean.householdLabel,
        clean.headOfHouseholdName,
        clean.minimalAddress ?? null,
        actor.userId,
        clean.clientGeneratedUuid ?? null,
      ]
    );
    return mapHousehold(res.rows[0]!);
  }

  async createHouseholdMember(
    tx: DbTransaction,
    actor: ActorContext,
    input: CreateHouseholdMemberInput
  ): Promise<HouseholdMemberRecord> {
    const clean = validateCreateHouseholdMemberInput(input);
    if (clean.clientGeneratedUuid) {
      const existingMember = await tx.query<MemberRow>(
        `SELECT id, household_id, village_id, client_generated_uuid, full_name,
                date_of_birth, approx_age_years, gender, relation_to_head,
                record_status, duplicate_of_member_id, version, created_at, updated_at
         FROM household_members
         WHERE id = $1 OR client_generated_uuid = $1
         LIMIT 1`,
        [clean.clientGeneratedUuid]
      );
      if (existingMember.rows[0]) {
        return mapMember(existingMember.rows[0]);
      }
    }

    const hhLookup = await tx.query<{ id: string }>(
      `SELECT id FROM households WHERE id = $1 OR client_generated_uuid = $1 LIMIT 1`,
      [clean.householdId]
    );
    const resolvedHouseholdId = hhLookup.rows[0]?.id ?? clean.householdId;

    const res = await tx.query<MemberRow>(
      `INSERT INTO household_members (
         id, household_id, village_id, client_generated_uuid, full_name,
         date_of_birth, approx_age_years, gender, relation_to_head,
         minimal_contact_phone, created_by
       )
       VALUES (COALESCE($11::uuid, gen_random_uuid()), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id, household_id, village_id, client_generated_uuid, full_name,
                 date_of_birth, approx_age_years, gender, relation_to_head,
                 record_status, duplicate_of_member_id, version, created_at, updated_at`,
      [
        resolvedHouseholdId,
        clean.villageId,
        clean.clientGeneratedUuid ?? null,
        clean.fullName,
        clean.dateOfBirth ?? null,
        clean.approxAgeYears ?? null,
        clean.gender,
        clean.relationToHead ?? null,
        clean.minimalContactPhone ?? null,
        actor.userId,
        clean.clientGeneratedUuid ?? null,
      ]
    );

    const member = res.rows[0]!;

    if (input.categoryCodes && input.categoryCodes.length > 0) {
      for (const code of input.categoryCodes) {
        await tx.query(
          `INSERT INTO patient_category_assignments (patient_id, category_id, assigned_by)
           SELECT $1, pc.id, $2
           FROM patient_categories pc
           WHERE pc.code = $3 AND pc.is_active = true
           ON CONFLICT (patient_id, category_id) DO NOTHING`,
          [member.id, actor.userId, code]
        );
      }
    }

    return mapMember(member);
  }

  async getMemberById(
    tx: DbTransaction,
    memberId: string
  ): Promise<HouseholdMemberRecord | null> {
    const cleanId = assertUuid(memberId, "memberId");
    const res = await tx.query<MemberRow>(
      `SELECT id, household_id, village_id, client_generated_uuid, full_name,
              date_of_birth, approx_age_years, gender, relation_to_head,
              record_status, duplicate_of_member_id, version, created_at, updated_at
       FROM household_members
       WHERE id = $1
       LIMIT 1`,
      [cleanId]
    );
    return res.rows[0] ? mapMember(res.rows[0]) : null;
  }

  /**
   * Flags a suspected duplicate patient record for controlled review without
   * automatically merging or deleting medical visit history.
   */
  async flagPossibleDuplicateMember(
    tx: DbTransaction,
    memberId: string,
    duplicateOfMemberId: string
  ): Promise<void> {
    const cleanMemberId = assertUuid(memberId, "memberId");
    const cleanDupId = assertUuid(duplicateOfMemberId, "duplicateOfMemberId");
    if (cleanMemberId === cleanDupId) {
      throw new ConflictError("A member cannot be flagged as a duplicate of itself.");
    }

    const res = await tx.query(
      `UPDATE household_members
       SET duplicate_of_member_id = $2, version = version + 1
       WHERE id = $1`,
      [cleanMemberId, cleanDupId]
    );
    if (res.rowCount === 0) {
      throw new NotFoundError("Member record not found.");
    }
  }

  async recordConsent(
    tx: DbTransaction,
    actor: ActorContext,
    input: RecordPatientConsentInput
  ): Promise<{ id: string }> {
    const patientId = assertUuid(input.patientId, "patientId");
    const capturedAtUtc = assertIsoUtcTimestamp(input.capturedAtUtc, "capturedAtUtc");
    const policyVersion = assertNonEmptyString(input.policyVersion, "policyVersion", 32);

    const res = await tx.query<{ id: string }>(
      `INSERT INTO patient_consents (
         patient_id, consent_scope, consent_status, captured_by, captured_at, policy_version
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [
        patientId,
        input.consentScope,
        input.consentStatus,
        actor.userId,
        capturedAtUtc,
        policyVersion,
      ]
    );
    return { id: res.rows[0]!.id };
  }

  async recordPatientAccessEvent(
    tx: DbTransaction,
    actor: ActorContext,
    patientId: string,
    accessPurpose: string,
    workflowContext: string
  ): Promise<void> {
    const cleanPatientId = assertUuid(patientId, "patientId");
    const role = actor.roles[0] ?? "UNKNOWN";
    await tx.query(
      `INSERT INTO patient_record_access_events (
         patient_id, actor_user_id, actor_role, access_purpose, workflow_context, correlation_id
       )
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        cleanPatientId,
        actor.userId,
        role,
        assertNonEmptyString(accessPurpose, "accessPurpose", 80),
        assertNonEmptyString(workflowContext, "workflowContext", 80),
        actor.correlationId,
      ]
    );
  }

  async listMembersByVillage(
    tx: DbTransaction,
    villageId: string,
    pagination: PaginationParams
  ): Promise<PaginatedResult<HouseholdMemberRecord>> {
    const cleanVillageId = assertUuid(villageId, "villageId");
    const { page, pageSize } = normalizePagination(pagination);
    const offset = (page - 1) * pageSize;

    const countRes = await tx.query<{ total: string }>(
      `SELECT COUNT(*)::TEXT AS total
       FROM household_members
       WHERE village_id = $1 AND record_status = 'ACTIVE'`,
      [cleanVillageId]
    );
    const totalCount = Number.parseInt(countRes.rows[0]?.total ?? "0", 10);

    const rowsRes = await tx.query<MemberRow>(
      `SELECT id, household_id, village_id, client_generated_uuid, full_name,
              date_of_birth, approx_age_years, gender, relation_to_head,
              record_status, duplicate_of_member_id, version, created_at, updated_at
       FROM household_members
       WHERE village_id = $1 AND record_status = 'ACTIVE'
       ORDER BY created_at DESC
       LIMIT $2 OFFSET $3`,
      [cleanVillageId, pageSize, offset]
    );

    return {
      items: rowsRes.rows.map(mapMember),
      page,
      pageSize,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    };
  }
}
