import type { DbTransaction } from "../connection/dbClient";
import type { AuthenticatedUserProfile } from "../contracts/apiContracts";
import type { UserRole } from "../contracts/common";
import { assertNonEmptyString } from "../validation/commonValidators";
import type { AuthRepository } from "./interfaces";

interface AuthLookupRow {
  [key: string]: unknown;
  id: string;
  username: string;
  email: string | null;
  full_name: string;
  status: string;
  roles: UserRole[] | null;
  phc_ids: string[] | null;
  village_ids: string[] | null;
  organization_id: string | null;
}

export class PostgresAuthRepository implements AuthRepository {
  async findActiveUserProfileByIdentifier(
    tx: DbTransaction,
    identifier: string
  ): Promise<AuthenticatedUserProfile | null> {
    const cleanIdentifier = assertNonEmptyString(identifier, "identifier", 255).toLowerCase();

    const res = await tx.query<AuthLookupRow>(
      `SELECT id, username, email, full_name, status, roles, phc_ids, village_ids, organization_id
       FROM auth_lookup_active_user($1)`,
      [cleanIdentifier]
    );

    const row = res.rows[0];
    if (!row) {
      return null;
    }

    return {
      id: row.id,
      username: row.username,
      email: row.email,
      fullName: row.full_name,
      status: row.status,
      roles: Array.isArray(row.roles) ? row.roles : [],
      phcIds: Array.isArray(row.phc_ids) ? row.phc_ids : [],
      villageIds: Array.isArray(row.village_ids) ? row.village_ids : [],
      organizationId: row.organization_id ?? undefined,
    };
  }

  async recordLoginEvent(
    tx: DbTransaction,
    params: {
      userId: string | null;
      outcome: "SUCCESS" | "FAILED_CREDENTIALS" | "LOCKED" | "LOGOUT";
      clientSurface: "WEB" | "ANDROID" | "API";
      failureReasonCode?: string;
      correlationId: string;
    }
  ): Promise<void> {
    await tx.query(
      `SELECT auth_record_login_event($1, $2, $3, $4, $5)`,
      [
        params.userId,
        params.outcome,
        params.clientSurface,
        params.failureReasonCode ?? null,
        params.correlationId,
      ]
    );
  }
}
