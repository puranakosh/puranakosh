#!/usr/bin/env bash
# T-04: Isolated, encrypted daily pg_dump backup for puranakosh-staging-postgres.
# Never touches /opt/nestops/* or non-Puranakosh containers/volumes.
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/opt/puranakosh/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
CONTAINER_NAME="${CONTAINER_NAME:-puranakosh-staging-postgres}"
DB_NAME="${DB_NAME:-puranakosh_staging}"
DB_USER="${DB_USER:-puranakosh}"
ENV_BACKUP="${ENV_BACKUP:-/opt/puranakosh/.env.backup}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_DUMP="${BACKUP_DIR}/${DB_NAME}_${TIMESTAMP}.dump"
OUT_ENC="${OUT_DUMP}.gpg"

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

if [[ -f "${ENV_BACKUP}" ]]; then
  # shellcheck disable=SC1090
  source "${ENV_BACKUP}"
fi

: "${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE must be set in ${ENV_BACKUP} or environment}"

echo "[$(date -u +%FT%TZ)] Dumping ${DB_NAME} from ${CONTAINER_NAME}..."
docker exec "${CONTAINER_NAME}" pg_dump -U "${DB_USER}" -d "${DB_NAME}" -Fc > "${OUT_DUMP}"

echo "[$(date -u +%FT%TZ)] Encrypting with AES256..."
gpg --batch --yes --symmetric --cipher-algo AES256 \
  --passphrase "${BACKUP_PASSPHRASE}" \
  --output "${OUT_ENC}" "${OUT_DUMP}"
rm -f "${OUT_DUMP}"
chmod 600 "${OUT_ENC}"

# Optional Cloudflare R2 upload hook (configure R2_REMOTE e.g. "r2:puranakosh-backups")
if [[ -n "${R2_REMOTE:-}" ]] && command -v rclone >/dev/null 2>&1; then
  echo "[$(date -u +%FT%TZ)] Uploading ${OUT_ENC} to ${R2_REMOTE}..."
  rclone copy "${OUT_ENC}" "${R2_REMOTE}"
fi

echo "[$(date -u +%FT%TZ)] Pruning local backups older than ${RETENTION_DAYS} days..."
find "${BACKUP_DIR}" -maxdepth 1 -name "${DB_NAME}_*.dump.gpg" -mtime +"${RETENTION_DAYS}" -delete

echo "[$(date -u +%FT%TZ)] Backup complete: $(ls -lh "${OUT_ENC}")"
