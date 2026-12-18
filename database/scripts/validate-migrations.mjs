import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbRoot = path.resolve(__dirname, "..");
const migrationsDir = path.join(dbRoot, "migrations");

const EXPECTED_TABLES = [
  "schema_migrations",
  "organizations",
  "phcs",
  "villages",
  "users",
  "roles",
  "permissions",
  "role_permissions",
  "user_role_assignments",
  "user_phc_assignments",
  "user_village_assignments",
  "asha_worker_profiles",
  "doctor_profiles",
  "supervisor_profiles",
  "households",
  "household_members",
  "patient_categories",
  "patient_category_assignments",
  "patient_consents",
  "patient_record_access_events",
  "health_visits",
  "visit_vitals",
  "visit_symptoms",
  "visit_screening_categories",
  "visit_notes",
  "risk_rule_sets",
  "risk_evaluations",
  "risk_evaluation_reasons",
  "referrals",
  "referral_status_history",
  "doctor_notes",
  "doctor_advice",
  "follow_ups",
  "follow_up_history",
  "individual_doctor_visit_requests",
  "doctor_village_assignments",
  "doctor_camp_assignments",
  "response_tasks",
  "response_task_history",
  "village_coverage_targets",
  "village_coverage_snapshots",
  "advisories",
  "advisory_targets",
  "advisory_delivery_status",
  "notifications",
  "notification_delivery_status",
  "outbreak_analyses",
  "outbreak_analysis_signals",
  "village_aggregate_reports",
  "report_jobs",
  "report_job_status",
  "sync_batches",
  "sync_items",
  "sync_conflicts",
  "sync_device_registry",
  "sync_error_events",
  "audit_events",
  "security_events",
  "login_events",
  "access_denied_events",
  "data_export_events",
  "retention_jobs",
  "visit_activity_contexts",
  "clinical_rule_versions",
  "clinical_rules",
  "clinical_approvals",
  "priority_alert_outbox",
];

const files = fs
  .readdirSync(migrationsDir)
  .filter((name) => name.endsWith(".sql"))
  .sort();

if (files.length === 0) {
  console.error("No migration SQL files found.");
  process.exit(1);
}

let combinedSql = "";
for (let i = 0; i < files.length; i += 1) {
  const file = files[i];
  const expectedPrefix = String(i + 1).padStart(4, "0") + "_";
  if (!file.startsWith(expectedPrefix)) {
    console.error(`Migration sequence mismatch: expected ${expectedPrefix}*, found ${file}`);
    process.exit(1);
  }

  const content = fs.readFileSync(path.join(migrationsDir, file), "utf8");
  if (!content.includes("BEGIN;") || !content.includes("COMMIT;")) {
    console.error(`Migration ${file} must wrap DDL in BEGIN; ... COMMIT;`);
    process.exit(1);
  }
  combinedSql += "\n" + content;
}

const missingTables = EXPECTED_TABLES.filter((tbl) => {
  const pattern = new RegExp(`CREATE\\s+TABLE\\s+IF\\s+NOT\\s+EXISTS\\s+${tbl}\\b`, "i");
  return !pattern.test(combinedSql);
});

if (missingTables.length > 0) {
  console.error(`Missing expected table definitions: ${missingTables.join(", ")}`);
  process.exit(1);
}

const executableSql = combinedSql.replace(/\/\*[\s\S]*?\*\//g, "").replace(/--.*$/gm, "");

if (/\baadhaar\b/i.test(executableSql)) {
  console.error("Forbidden Aadhaar column or reference detected in SQL migrations.");
  process.exit(1);
}

if (/\bFLOAT\b|\bDOUBLE\s+PRECISION\b|\bREAL\b/i.test(executableSql)) {
  console.error("Floating-point column type detected; use NUMERIC for exact precision.");
  process.exit(1);
}

// Phase B RLS coverage checks (all 62 tables must enable and force RLS)
const missingRls = EXPECTED_TABLES.filter((tbl) => {
  const enableRe = new RegExp(`ALTER\\s+TABLE\\s+${tbl}\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY`, "i");
  const forceRe = new RegExp(`ALTER\\s+TABLE\\s+${tbl}\\s+FORCE\\s+ROW\\s+LEVEL\\s+SECURITY`, "i");
  return !enableRe.test(executableSql) || !forceRe.test(executableSql);
});

if (missingRls.length > 0) {
  console.error(`Missing ENABLE+FORCE RLS on table(s): ${missingRls.join(", ")}`);
  process.exit(1);
}

// Verify SECURITY DEFINER functions harden search_path
const secDefCount = (executableSql.match(/^\s*SECURITY\s+DEFINER\s*$/gim) || []).length;
const searchPathCount =
  (executableSql.match(/^\s*SET\s+search_path\s*=\s*public,\s*pg_temp\s*;?\s*$/gim) || []).length;
if (secDefCount > 0 && searchPathCount < secDefCount) {
  console.error(
    `SECURITY DEFINER count (${secDefCount}) exceeds safe SET search_path count (${searchPathCount}).`
  );
  process.exit(1);
}

console.log(
  `Validated ${files.length} sequential migrations, all ${EXPECTED_TABLES.length} tables, and Phase B RLS/SECURITY DEFINER rules cleanly.`
);
