#!/usr/bin/env bash
set -euo pipefail

DUMP_FILE="${1:?Usage: restore-postgres.sh <dump_file> <target_database_url>}"
TARGET_DB_URL="${2:-${RESTORE_TEST_DATABASE_URL:-}}"

if [[ "${APP_ENV:-development}" == "production" ]]; then
  echo "Safety block: restore script cannot run when APP_ENV=production." >&2
  exit 1
fi

if [[ -z "${TARGET_DB_URL}" ]]; then
  echo "Error: target database URL must be provided." >&2
  exit 1
fi

if [[ -f "${DUMP_FILE}.sha256" ]]; then
  sha256sum -c "${DUMP_FILE}.sha256"
fi

pg_restore --clean --if-exists --no-owner --no-privileges --dbname="${TARGET_DB_URL}" "${DUMP_FILE}"
echo "Restore completed cleanly."
