#!/usr/bin/env bash
set -euo pipefail

# Automated QA Database Backup Script (MySQL 8.4 + MongoDB 7.0)
# Schedule via cron: 0 2 * * * /opt/espacio/infra/aws/scripts/backup-qa-dbs.sh

BACKUP_DIR="${BACKUP_DIR:-/var/backups/espacio-qa}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
RETENTION_DAYS="${RETENTION_DAYS:-7}"

mkdir -p "$BACKUP_DIR"

echo "[$TIMESTAMP] Starting MySQL 8.4 backup..."
docker exec espacio-qa-mysql mysqldump \
  -u root -p"${MYSQL_ROOT_PASSWORD}" \
  --single-transaction --routines --triggers "${MYSQL_DATABASE}" \
  | gzip > "${BACKUP_DIR}/mysql-${TIMESTAMP}.sql.gz"

echo "[$TIMESTAMP] Starting MongoDB 7.0 backup..."
docker exec espacio-qa-mongodb mongodump \
  --username="${MONGO_INITDB_ROOT_USERNAME}" \
  --password="${MONGO_INITDB_ROOT_PASSWORD}" \
  --authenticationDatabase=admin \
  --db="${MONGO_DATABASE}" \
  --archive --gzip > "${BACKUP_DIR}/mongo-${TIMESTAMP}.archive.gz"

echo "[$TIMESTAMP] Pruning backups older than ${RETENTION_DAYS} days..."
find "$BACKUP_DIR" -type f -name "*.gz" -mtime +"$RETENTION_DAYS" -delete

echo "[$TIMESTAMP] QA backup completed successfully in ${BACKUP_DIR}."
