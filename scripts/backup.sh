#!/usr/bin/env bash
# =============================================================================
# backup.sh — резервное копирование базы данных PostgreSQL
# Запускается через cron: 0 2 * * * root /opt/backup/backup.sh
# =============================================================================

set -euo pipefail

# ── Конфигурация ──────────────────────────────────────────────────────────────
BACKUP_DIR="${BACKUP_DIR:-/var/backups/shop}"
POSTGRES_HOST="${POSTGRES_HOST:-localhost}"
POSTGRES_PORT="${POSTGRES_PORT:-5432}"
POSTGRES_DB="${POSTGRES_DB:-shopdb}"
POSTGRES_USER="${POSTGRES_USER:-shop_user}"
PGPASSWORD="${PGPASSWORD:-}"
RETENTION_DAYS="${RETENTION_DAYS:-7}"

TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="${BACKUP_DIR}/shop_${TIMESTAMP}.sql.gz"

# ── Создать директорию если не существует ─────────────────────────────────────
mkdir -p "${BACKUP_DIR}"

# ── Создать дамп ──────────────────────────────────────────────────────────────
logger -t shop-backup "INFO: Starting database backup to ${BACKUP_FILE}"

export PGPASSWORD

if pg_dump \
    -h "${POSTGRES_HOST}" \
    -p "${POSTGRES_PORT}" \
    -U "${POSTGRES_USER}" \
    "${POSTGRES_DB}" | gzip -9 > "${BACKUP_FILE}"; then
    logger -t shop-backup "INFO: pg_dump completed successfully"
else
    logger -t shop-backup "ERROR: pg_dump failed"
    exit 1
fi

# ── Проверить целостность дампа ───────────────────────────────────────────────
if gzip -t "${BACKUP_FILE}" 2>/dev/null; then
    logger -t shop-backup "INFO: Integrity check PASSED for ${BACKUP_FILE}"
else
    logger -t shop-backup "ERROR: Integrity check FAILED for ${BACKUP_FILE} — removing corrupt file"
    rm -f "${BACKUP_FILE}"
    exit 1
fi

# ── Ротация: удалить файлы старше RETENTION_DAYS дней ────────────────────────
DELETED=$(find "${BACKUP_DIR}" -name "shop_*.sql.gz" -mtime "+${RETENTION_DAYS}" -print -delete | wc -l)
logger -t shop-backup "INFO: Rotation complete — deleted ${DELETED} old backup(s) older than ${RETENTION_DAYS} days"

logger -t shop-backup "INFO: Backup finished successfully: ${BACKUP_FILE}"
