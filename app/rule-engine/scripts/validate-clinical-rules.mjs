/* global console, process */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ruleEngineDir = path.resolve(__dirname, "..");
const repoRoot = path.resolve(ruleEngineDir, "../..");

const canonicalPath = path.join(ruleEngineDir, "rules", "reference-screening-rules.v1.json");
const androidSharedPath = path.join(repoRoot, "app", "frontend", "shared", "age-screening-rules.v1.json");
const packetOutPath = path.join(ruleEngineDir, "CLINICAL_SIGN_OFF_PACKET.md");

const NUMERIC_OPERATORS = new Set(["LT", "LTE", "GT", "GTE", "EQ", "BETWEEN"]);
const ALLOWED_STATUSES = new Set([
  "DRAFT",
  "PENDING_REVIEW",
  "APPROVED",
  "ACTIVE",
  "DEPRECATED",
  "DISABLED",
]);
const ALLOWED_REVIEW_STATUSES = new Set([
  "REFERENCE_ONLY",
  "NEEDS_CLINICAL_REVIEW",
  "APPROVED",
  "ACTIVE",
]);

function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value !== null && typeof value === "object") {
    const out = {};
    for (const k of Object.keys(value).sort()) {
      out[k] = sortKeys(value[k]);
    }
    return out;
  }
  return value;
}

function main() {
  const canonicalRaw = fs.readFileSync(canonicalPath, "utf8");
  const ruleSet = JSON.parse(canonicalRaw);
  const rules = Array.isArray(ruleSet.rules) ? ruleSet.rules : [];

  if (rules.length === 0) {
    throw new Error("Rule bundle contains 0 clinical rules.");
  }

  // 1. Parity with Android shared bundle
  if (!fs.existsSync(androidSharedPath)) {
    throw new Error(`Missing Android shared rule bundle at ${androidSharedPath}`);
  }
  const canonicalSha = crypto.createHash("sha256").update(canonicalRaw, "utf8").digest("hex");
  const androidSha = crypto
    .createHash("sha256")
    .update(fs.readFileSync(androidSharedPath, "utf8"), "utf8")
    .digest("hex");
  if (canonicalSha !== androidSha) {
    throw new Error(
      `Rule bundle drift detected between canonical (${canonicalSha}) and Android shared (${androidSha}).`
    );
  }

  // 2. Governance & citation validation for each rule
  const seenIds = new Set();
  const statusCounts = {};
  const reviewCounts = {};

  for (const rule of rules) {
    if (!rule.rule_id || seenIds.has(rule.rule_id)) {
      throw new Error(`Duplicate or missing rule_id: ${rule.rule_id}`);
    }
    seenIds.add(rule.rule_id);

    if (!ALLOWED_STATUSES.has(rule.status)) {
      throw new Error(`Invalid governance status on ${rule.rule_id}: ${rule.status}`);
    }
    if (!ALLOWED_REVIEW_STATUSES.has(rule.threshold_review_status)) {
      throw new Error(
        `Invalid threshold_review_status on ${rule.rule_id}: ${rule.threshold_review_status}`
      );
    }

    if (NUMERIC_OPERATORS.has(rule.operator) && (!rule.unit || !String(rule.unit).trim())) {
      throw new Error(`Numeric rule ${rule.rule_id} must declare explicit measurement unit.`);
    }

    if (!rule.reason?.trim() || !rule.action?.trim()) {
      throw new Error(`Rule ${rule.rule_id} is missing deterministic reason or action text.`);
    }

    if (!rule.source_name?.trim() || !rule.source_url?.trim() || !rule.guideline_version?.trim()) {
      throw new Error(`Rule ${rule.rule_id} is missing guideline citation metadata.`);
    }

    // Safety check: no rule may claim APPROVED/ACTIVE without clinical_reviewer + approval_date
    if (
      (rule.status === "APPROVED" ||
        rule.status === "ACTIVE" ||
        rule.threshold_review_status === "APPROVED" ||
        rule.threshold_review_status === "ACTIVE") &&
      (!rule.clinical_reviewer || !rule.approval_date)
    ) {
      throw new Error(
        `Unsafe state on ${rule.rule_id}: marked APPROVED/ACTIVE without clinical_reviewer and approval_date.`
      );
    }

    statusCounts[rule.status] = (statusCounts[rule.status] ?? 0) + 1;
    reviewCounts[rule.threshold_review_status] =
      (reviewCounts[rule.threshold_review_status] ?? 0) + 1;
  }

  const canonicalPayloadDigest = crypto
    .createHash("sha256")
    .update(
      JSON.stringify(
        sortKeys({
          ruleSetId: ruleSet.ruleSetId,
          ruleVersion: ruleSet.ruleVersion,
          guidelineVersion: ruleSet.guidelineVersion,
          rules,
        })
      ),
      "utf8"
    )
    .digest("hex");

  if (process.argv.includes("--write-packet")) {
    const rows = rules
      .map((r) => {
        const thresholdText =
          r.threshold !== undefined && r.threshold !== null
            ? `${r.operator} ${r.threshold}${r.unit ? ` ${r.unit}` : ""}`
            : r.operator;
        const ageText =
          r.age_min !== undefined && r.age_max !== undefined
            ? `${r.age_group} (${r.age_min}–${r.age_max} ${r.age_unit ?? ""})`.trim()
            : `${r.age_group}${r.age_min !== undefined ? ` (>=${r.age_min} ${r.age_unit ?? ""})` : ""}`;
        return `| \`${r.rule_id}\` | ${ageText} | ${r.parameter} | \`${thresholdText}\` | \`${r.risk_level}\` | \`${r.status}\` / \`${r.threshold_review_status}\` | [${r.guideline_version}](${r.source_url}) | [ ] |`;
      })
      .join("\n");

    const markdown = `# SwasthSetu — Clinical Rule Sign-Off & Validation Packet

> **Safety Gate:** Every draft rule in \`${ruleSet.ruleVersion}\` is currently gated by \`PRODUCTION_CLINICAL\` fail-closed enforcement. **Zero rules are approved for live patient care** until signed below by an authorized Medical Officer and activated via \`POST /api/v1/rules/approve\` -> \`POST /api/v1/rules/activate\`.

- **Rule Set ID:** \`${ruleSet.ruleSetId}\`
- **Rule Version:** \`${ruleSet.ruleVersion}\`
- **Bundle Governance Status:** \`${ruleSet.status}\` / \`${ruleSet.thresholdReviewStatus}\`
- **Total Rules Audited:** ${rules.length}
- **Canonical File SHA-256:** \`${canonicalSha}\`
- **Canonical Payload Checksum:** \`${canonicalPayloadDigest}\`
- **Android Shared Parity:** Verified exact SHA-256 match with \`app/frontend/shared/age-screening-rules.v1.json\`

---

## Threshold & Guideline Review Matrix

| Rule ID | Age / Scope | Parameter | Operator & Threshold | Risk Tier | Governance Status | Reference Citation | Medical Officer Sign-Off |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
${rows}

---

## Qualified Clinical Reviewer Sign-Off Block

- **Reviewer Full Name & Designation:** _Pending Medical Officer Review_
- **Medical Council Registration Number (\`medicalRegistrationRef\`):** _Pending_
- **Jurisdiction / State Protocol Checked:** National NHM/ICMR + Maharashtra State STG
- **Review Decision:** \`PENDING\` (Keep \`PRODUCTION_CLINICAL\` blocked until signed)
- **Approved Effective Window (\`effective_from\` -> \`effective_until\`):** _Pending_
`;
    fs.writeFileSync(packetOutPath, markdown, "utf8");
    console.log(`Generated ${packetOutPath}`);
  }

  console.log(
    JSON.stringify({
      ok: true,
      ruleVersion: ruleSet.ruleVersion,
      totalRules: rules.length,
      bundleStatus: ruleSet.status,
      thresholdReviewStatus: ruleSet.thresholdReviewStatus,
      statusCounts,
      reviewCounts,
      canonicalFileSha256: canonicalSha,
      canonicalPayloadChecksum: canonicalPayloadDigest,
      androidSharedParity: true,
    })
  );
}

main();
