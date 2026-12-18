import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbRoot = path.resolve(__dirname, "..");
const require = createRequire(path.join(dbRoot, "data-layer", "package.json"));
const { Client } = require("pg");

function loadEnvFile(envPath) {
  const out = {};
  if (!fs.existsSync(envPath)) return out;
  for (const rawLine of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

const env = loadEnvFile(path.join(dbRoot, ".env"));
const directUrl = env.DATABASE_DIRECT_URL || env.DATABASE_URL;
if (!directUrl) {
  console.error("Missing DATABASE_DIRECT_URL / DATABASE_URL in database/.env");
  process.exit(1);
}

const client = new Client({
  connectionString: directUrl,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 10000,
});

await client.connect();
try {
  const existingRes = await client.query("SELECT version FROM schema_migrations");
  const applied = new Set(existingRes.rows.map((r) => String(r.version)));

  const migrationsDir = path.join(dbRoot, "migrations");
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  const appliedNow = [];
  for (const file of files) {
    const prefix = file.slice(0, 4);
    if (!applied.has(prefix)) {
      const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
      await client.query(sql);
      appliedNow.push(file);
    }
  }

  const finalMig = await client.query("SELECT COUNT(*)::int AS cnt FROM schema_migrations");
  const tblCount = await client.query(
    "SELECT COUNT(*)::int AS cnt FROM pg_tables WHERE schemaname = 'public'"
  );
  const outboxCheck = await client.query("SELECT to_regclass('public.priority_alert_outbox')::text AS reg");

  console.log(
    JSON.stringify({
      appliedNow,
      migrationsCount: finalMig.rows[0].cnt,
      publicTablesCount: tblCount.rows[0].cnt,
      priorityAlertOutboxTable: outboxCheck.rows[0].reg,
    })
  );
} finally {
  await client.end();
}
