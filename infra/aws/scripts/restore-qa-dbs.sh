#!/usr/bin/env bash
set -euo pipefail

# Automated QA Database Restore & Verification Script
# Usage: ./restore-qa-dbs.sh <mysql-backup.sql.gz> <mongo-backup.archive.gz>

MYSQL_BACKUP="${1:?Missing MySQL backup file path}"
MONGO_BACKUP="${2:?Missing MongoDB backup file path}"

echo "Restoring MySQL 8.4 from ${MYSQL_BACKUP}..."
gunzip -c "$MYSQL_BACKUP" | docker exec -i espacio-qa-mysql mysql \
  -u root -p"${MYSQL_ROOT_PASSWORD}" "${MYSQL_DATABASE}"

echo "Restoring MongoDB 7.0 from ${MONGO_BACKUP}..."
docker exec -i espacio-qa-mongodb mongorestore \
  --username="${MONGO_INITDB_ROOT_USERNAME}" \
  --password="${MONGO_INITDB_ROOT_PASSWORD}" \
  --authenticationDatabase=admin \
  --drop --archive --gzip < "$MONGO_BACKUP"

echo "Verifying restored MySQL tables and MongoDB collections..."
docker exec espacio-qa-mysql mysql -u root -p"${MYSQL_ROOT_PASSWORD}" -e "SHOW TABLES;" "${MYSQL_DATABASE}"
docker exec espacio-qa-mongodb mongosh --quiet --eval "db.getSiblingDB('${MONGO_DATABASE}').getCollectionNames()"

echo "QA restore verification completed successfully."
