import fs from "node:fs";
import path from "node:path";
import type { ActorContext, AuditRepository, DbTransactionManager } from "@swasthsetu/data-layer";
import {
  activateRuleSet,
  approveRuleSet,
  checkDeviceRuleFreshness,
  computeRuleSetChecksum,
  evaluateScreeningVisit,
  type ClinicalRuleSetVersion,
  type EvaluationSource,
  type RiskEvaluationResult,
  type RuleFreshnessStatus,
  type ScreeningVisitInput,
} from "@swasthsetu/rule-engine";

function loadDefaultDraftBundle(): ClinicalRuleSetVersion {
  const candidates = [
    path.resolve(process.cwd(), "app/rule-engine/rules/reference-screening-rules.v1.json"),
    path.resolve(process.cwd(), "../rule-engine/rules/reference-screening-rules.v1.json"),
    path.resolve(__dirname, "../../../../../app/rule-engine/rules/reference-screening-rules.v1.json"),
    path.resolve(__dirname, "../../../../rule-engine/rules/reference-screening-rules.v1.json"),
  ];
  const filePath = candidates.find((p) => fs.existsSync(p));
  if (!filePath) {
    throw new Error("Unable to locate canonical reference-screening-rules.v1.json bundle.");
  }
  const raw = JSON.parse(fs.readFileSync(filePath, "utf8")) as ClinicalRuleSetVersion;
  return {
    ...raw,
    checksumSha256: computeRuleSetChecksum(raw),
  };
}

export class RuleRegistryService {
  private readonly versions = new Map<string, ClinicalRuleSetVersion>();
  private draftVersion: ClinicalRuleSetVersion;
  private activeVersion: ClinicalRuleSetVersion | null = null;

  constructor(
    private readonly db: DbTransactionManager,
    private readonly auditRepo: AuditRepository
  ) {
    this.draftVersion = loadDefaultDraftBundle();
    this.versions.set(this.draftVersion.ruleVersion, this.draftVersion);
  }

  getActiveBundle(): ClinicalRuleSetVersion | null {
    return this.activeVersion;
  }

  getLatestDraftOrActive(): ClinicalRuleSetVersion {
    return this.activeVersion ?? this.draftVersion;
  }

  checkFreshness(deviceRuleVersion?: string, deviceChecksum?: string): RuleFreshnessStatus {
    const active = this.activeVersion;
    return checkDeviceRuleFreshness({
      deviceRuleVersion: deviceRuleVersion?.trim() || "none",
      deviceChecksum: deviceChecksum?.trim() || "none",
      serverLatestVersion: active?.ruleVersion ?? null,
      serverLatestChecksum: active?.checksumSha256 ?? null,
    });
  }

  async approveVersion(
    actor: ActorContext,
    reviewerName: string,
    targetVersion?: string,
    medicalRegistrationRef?: string
  ): Promise<ClinicalRuleSetVersion> {
    const candidate =
      (targetVersion ? this.versions.get(targetVersion) : undefined) ?? this.draftVersion;

    const isDoctor = actor.roles.includes("DOCTOR");
    const approved = approveRuleSet(
      candidate,
      {
        userId: actor.userId,
        fullName: reviewerName,
        role: isDoctor ? "DOCTOR" : actor.roles[0] ?? "SUPERVISOR",
        isAuthorizedClinicalReviewer: isDoctor,
        medicalRegistrationRef,
      },
      new Date().toISOString()
    );

    this.versions.set(approved.ruleVersion, approved);
    this.draftVersion = approved;

    await this.db.withAuthorizedTransaction(actor, async (tx) => {
      await this.auditRepo.appendAuditEvent(tx, {
        actorUserId: actor.userId,
        actorRole: actor.roles[0] ?? "DOCTOR",
        action: "RULE_SET_APPROVED",
        entityType: "clinical_rule_versions",
        entityId: approved.ruleSetId,
        safeMetadata: {
          ruleVersion: approved.ruleVersion,
          checksumSha256: approved.checksumSha256,
        },
        correlationId: actor.correlationId,
      });
    });

    return approved;
  }

  async activateVersion(
    actor: ActorContext,
    reviewerName: string,
    targetVersion: string,
    effectiveUntilUtc: string | null = null
  ): Promise<ClinicalRuleSetVersion> {
    const candidate = this.versions.get(targetVersion) ?? this.draftVersion;
    const isDoctor = actor.roles.includes("DOCTOR");
    const active = activateRuleSet(
      candidate,
      {
        userId: actor.userId,
        fullName: reviewerName,
        role: isDoctor ? "DOCTOR" : actor.roles[0] ?? "SUPERVISOR",
        isAuthorizedClinicalReviewer: isDoctor,
      },
      new Date().toISOString(),
      effectiveUntilUtc
    );

    this.versions.set(active.ruleVersion, active);
    this.activeVersion = active;

    await this.db.withAuthorizedTransaction(actor, async (tx) => {
      await this.auditRepo.appendAuditEvent(tx, {
        actorUserId: actor.userId,
        actorRole: actor.roles[0] ?? "DOCTOR",
        action: "RULE_SET_ACTIVATED",
        entityType: "clinical_rule_versions",
        entityId: active.ruleSetId,
        safeMetadata: {
          ruleVersion: active.ruleVersion,
          checksumSha256: active.checksumSha256,
          effectiveUntil: active.effectiveUntil,
        },
        correlationId: actor.correlationId,
      });
    });

    return active;
  }

  evaluateVisit(params: {
    visit: ScreeningVisitInput;
    evaluationMode: "PRODUCTION_CLINICAL" | "SANDBOX_PREVIEW";
    evaluationSource: EvaluationSource;
    deviceRuleVersion?: string;
    deviceChecksum?: string;
  }): RiskEvaluationResult {
    const ruleSet =
      params.evaluationMode === "PRODUCTION_CLINICAL"
        ? (this.activeVersion ?? this.draftVersion)
        : (this.activeVersion ?? this.draftVersion);

    const freshnessStatus = params.deviceRuleVersion
      ? this.checkFreshness(params.deviceRuleVersion, params.deviceChecksum)
      : undefined;

    return evaluateScreeningVisit(params.visit, {
      ruleSet,
      evaluationMode: params.evaluationMode,
      evaluationSource: params.evaluationSource,
      freshnessStatus,
    });
  }
}
