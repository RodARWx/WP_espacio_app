# MongoDB 7.0 Initial Schema & Validation (`GPWP-82` / `BE-18`)

Mount `infra/docker/mongo-init` to `/docker-entrypoint-initdb.d:ro` in `infra/docker/docker-compose.local.yml` (`DEVOPS-16`) to automatically enforce schema validation and indexes on container startup.

## Collections & Indexes
1. **`spatial_sheets`** (`schemas/spatial_sheets.validator.json`)
   - `uq_spatial_sheets_property_id`: unique `{ propertyId: 1 }`
   - `idx_spatial_sheets_location_2dsphere`: GeoJSON `{ location: "2dsphere" }`
   - `idx_spatial_sheets_door_clearance`: `{ "accessSpecs.mainDoorWidth": 1, "accessSpecs.mainDoorHeight": 1 }`
   - `idx_spatial_sheets_kind`: `{ propertyKind: 1 }`
2. **`domain_audit_logs`** (`schemas/domain_audit_logs.validator.json`)
   - `ttl_domain_audit_logs_365d`: TTL index `{ occurredAt: 1 }` with `expireAfterSeconds: 31536000` (365 days)
   - `idx_domain_audit_logs_aggregate_timeline`: `{ aggregateType: 1, aggregateId: 1, occurredAt: -1 }`

## Sample Documents
- `samples/spatial_sheet.sample.json`
- `samples/domain_audit_log.sample.json`
