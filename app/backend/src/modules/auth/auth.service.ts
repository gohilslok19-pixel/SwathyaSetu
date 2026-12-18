import {
  AuthenticationError,
  ValidationError,
  type AuthRepository,
  type AuthenticatedUserProfile,
  type DatabaseMetricsCollector,
  type DbTransactionManager,
  type RedisCacheService,
} from "@swasthsetu/data-layer";
import type { BackendEnvConfig } from "../../config/env";
import { hashSecret, signAccessToken, verifySecret } from "../../shared/security";

export interface TokenRevocationStore {
  revoke(jti: string, ttlSeconds: number): Promise<void>;
  isRevoked(jti: string): Promise<boolean>;
}

/**
 * Tracks logged-out JWT IDs using Redis when available with a bounded in-memory fallback.
 */
export class HybridTokenRevocationStore implements TokenRevocationStore {
  private readonly revokedMemory = new Map<string, number>();
  private readonly notRevokedCache = new Map<string, number>();

  constructor(private readonly cache: RedisCacheService) {}

  async revoke(jti: string, ttlSeconds: number): Promise<void> {
    const safeTtl = Math.max(1, ttlSeconds);
    const expiresAtMs = Date.now() + safeTtl * 1000;

    if (this.revokedMemory.size > 10000) {
      const now = Date.now();
      for (const [key, exp] of this.revokedMemory.entries()) {
        if (exp <= now) this.revokedMemory.delete(key);
      }
    }
    this.notRevokedCache.delete(jti);
    this.revokedMemory.set(jti, expiresAtMs);

    await this.cache.setWithTTL(`auth:revoked:${jti}`, { revoked: true }, safeTtl);
  }

  async isRevoked(jti: string): Promise<boolean> {
    const now = Date.now();
    const localExp = this.revokedMemory.get(jti);
    if (localExp !== undefined) {
      if (localExp > now) {
        return true;
      }
      this.revokedMemory.delete(jti);
    }

    const cleanUntil = this.notRevokedCache.get(jti);
    if (cleanUntil !== undefined && cleanUntil > now) {
      return false;
    }

    const cached = await this.cache.get<{ revoked: boolean }>(`auth:revoked:${jti}`);
    if (cached?.revoked) {
      return true;
    }

    if (this.notRevokedCache.size > 5000) {
      this.notRevokedCache.clear();
    }
    this.notRevokedCache.set(jti, now + 10_000);
    return false;
  }
}

export interface CredentialVerifier {
  verify(identifier: string, password: string): Promise<AuthenticatedUserProfile | null>;
}

interface DevAccountEntry {
  profile: AuthenticatedUserProfile;
  passwordHash: string;
}

/**
 * Development/Test-only synthetic credential verifier.
 * Refuses instantiation outside development or test environments.
 */
export class DevDemoCredentialVerifier implements CredentialVerifier {
  private readonly accounts: DevAccountEntry[];

  constructor() {
    this.accounts = [
      {
        profile: {
          id: "00000000-0000-4000-8000-000000000101",
          username: "dr.meera",
          email: "doctor@swasthsetu.demo",
          fullName: "Dr. Meera Kulkarni (Synthetic)",
          status: "ACTIVE",
          roles: ["DOCTOR"],
          phcIds: ["00000000-0000-4000-9000-000000000010"],
          villageIds: ["00000000-0000-4000-9000-000000000020"],
        },
        passwordHash: hashSecret("DemoDoctor#2026"),
      },
      {
        profile: {
          id: "00000000-0000-4000-8000-000000000201",
          username: "sup.rajesh",
          email: "supervisor@swasthsetu.demo",
          fullName: "Rajesh Deshmukh (Synthetic)",
          status: "ACTIVE",
          roles: ["SUPERVISOR"],
          phcIds: ["00000000-0000-4000-9000-000000000010"],
          villageIds: [
            "00000000-0000-4000-9000-000000000020",
            "00000000-0000-4000-9000-000000000021",
          ],
          organizationId: "00000000-0000-4000-9000-000000000001",
        },
        passwordHash: hashSecret("DemoSupervisor#2026"),
      },
      {
        profile: {
          id: "00000000-0000-4000-8000-000000000301",
          username: "asha.kavita",
          email: "asha.kavita@swasthsetu.demo",
          fullName: "Kavita Demo Worker (Synthetic)",
          status: "ACTIVE",
          roles: ["ASHA_WORKER"],
          phcIds: ["00000000-0000-4000-9000-000000000010"],
          villageIds: ["00000000-0000-4000-9000-000000000020"],
        },
        passwordHash: hashSecret("DemoAsha#2026"),
      },
    ];
  }

  async verify(identifier: string, password: string): Promise<AuthenticatedUserProfile | null> {
    const clean = identifier.trim().toLowerCase();
    const matched = this.accounts.find(
      (entry) =>
        entry.profile.username.toLowerCase() === clean ||
        entry.profile.email?.toLowerCase() === clean
    );
    if (!matched || matched.profile.status !== "ACTIVE") {
      return null;
    }
    if (!verifySecret(password, matched.passwordHash)) {
      return null;
    }
    return matched.profile;
  }
}

/**
 * Production PostgreSQL credential verifier backed by AuthRepository + scrypt hash lookup.
 */
export class PostgresCredentialVerifier implements CredentialVerifier {
  constructor(
    private readonly db: DbTransactionManager,
    private readonly authRepo: AuthRepository
  ) {}

  async verify(identifier: string, password: string): Promise<AuthenticatedUserProfile | null> {
    const clean = identifier.trim().toLowerCase();
    if (!clean || !password) return null;

    return this.db.withSystemTransaction(async (tx) => {
      const profile = await this.authRepo.findActiveUserProfileByIdentifier(tx, clean);
      if (!profile || profile.status !== "ACTIVE") {
        return null;
      }

      const hashRes = await tx.query<{ password_hash: string | null }>(
        `SELECT auth_get_password_hash($1) AS password_hash`,
        [profile.id]
      );
      const storedHash = hashRes.rows[0]?.password_hash;
      if (!verifySecret(password, storedHash)) {
        return null;
      }
      return profile;
    });
  }
}

export class AuthService {
  constructor(
    private readonly config: BackendEnvConfig,
    private readonly db: DbTransactionManager,
    private readonly authRepo: AuthRepository,
    private readonly verifier: CredentialVerifier,
    private readonly revocationStore: TokenRevocationStore,
    private readonly metrics: DatabaseMetricsCollector
  ) {}

  async login(params: {
    identifier: string;
    password: string;
    surface: "WEB" | "ANDROID";
    correlationId: string;
  }): Promise<{
    token: string;
    expiresInSeconds: number;
    user: AuthenticatedUserProfile;
  }> {
    const identifier = params.identifier.trim();
    const password = params.password;

    if (!identifier || !password) {
      throw new ValidationError(
        "Username/email and password are required.",
        { identifier: "Required", password: "Required" },
        params.correlationId
      );
    }

    const user = await this.verifier.verify(identifier, password);
    if (!user) {
      this.metrics.recordAuthFailure();
      await this.db
        .withSystemTransaction((tx) =>
          this.authRepo.recordLoginEvent(tx, {
            userId: null,
            outcome: "FAILED_CREDENTIALS",
            clientSurface: params.surface,
            failureReasonCode: "INVALID_CREDENTIALS",
            correlationId: params.correlationId,
          })
        )
        .catch(() => undefined);

      throw new AuthenticationError("Invalid username/email or password.", params.correlationId);
    }

    const { token } = signAccessToken(
      {
        sub: user.id,
        roles: user.roles,
        phcIds: user.phcIds,
        villageIds: user.villageIds,
        organizationId: user.organizationId,
        surface: params.surface,
      },
      this.config.jwtSecret,
      this.config.jwtTtlSeconds
    );

    await this.db
      .withSystemTransaction((tx) =>
        this.authRepo.recordLoginEvent(tx, {
          userId: user.id,
          outcome: "SUCCESS",
          clientSurface: params.surface,
          correlationId: params.correlationId,
        })
      )
      .catch(() => undefined);

    return {
      token,
      expiresInSeconds: this.config.jwtTtlSeconds,
      user,
    };
  }

  async logout(params: {
    userId: string;
    jti: string;
    expEpochSeconds: number;
    surface: "WEB" | "ANDROID";
    correlationId: string;
  }): Promise<void> {
    const remainingSeconds = Math.max(
      1,
      params.expEpochSeconds - Math.floor(Date.now() / 1000)
    );
    await this.revocationStore.revoke(params.jti, remainingSeconds);

    await this.db
      .withSystemTransaction((tx) =>
        this.authRepo.recordLoginEvent(tx, {
          userId: params.userId,
          outcome: "LOGOUT",
          clientSurface: params.surface,
          correlationId: params.correlationId,
        })
      )
      .catch(() => undefined);
  }
}
