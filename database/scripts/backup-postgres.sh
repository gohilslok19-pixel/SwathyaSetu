#!/usr/bin/env bash
set -euo pipefail

DATABASE_URL="${1:-${DATABASE_DIRECT_URL:-}}"
OUTPUT_DIR="${2:-./database/backups}"

if [[ -z "${DATABASE_URL}" ]]; then
  echo "Error: DATABASE_DIRECT_URL or first argument must be set." >&2
  exit 1
fi

mkdir -p "${OUTPUT_DIR}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DUMP_FILE="${OUTPUT_DIR}/swasthsetu_${TIMESTAMP}.dump"
SHA_FILE="${DUMP_FILE}.sha256"

echo "Creating logical backup at ${DUMP_FILE}..."
pg_dump --format=custom --no-owner --no-privileges --file="${DUMP_FILE}" "${DATABASE_URL}"

echo "Verifying dump archive readability..."
pg_restore --list "${DUMP_FILE}" > /dev/null

sha256sum "${DUMP_FILE}" > "${SHA_FILE}"
echo "Backup verified successfully: ${SHA_FILE}"
