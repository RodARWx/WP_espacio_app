# BA-11 — Thursday Live Demo Runbook (Sprint 3)

**Project:** ESPACIO (`RodARWx/WP_espacio_app`)  
**Jira:** GPWP-117 (BA-11)  
**Owner:** Ioshua Gabriel Rosero (BA/SM-QA)  
**Target demo date:** 2026-12-10

## 1. Demo Objective
Demonstrate the Sprint 3 E2E flow with technical evidence: validated visit scheduling form, offline-first sync, secure API behavior, audit/soft-delete traceability, and QA/PROD operational health.

## 2. Pre-Class Checklist (T-30 to T-10 min)

### 2.1 Tabs / Windows to open before class
- [ ] GitHub repo: `https://github.com/RodARWx/WP_espacio_app` (develop + PRs + Actions).
- [ ] Jira board/filter: GPWP Sprint 3 (`BA-11/12`, `FE-17`, dependencies).
- [ ] Confluence GPWP pages (Governance, UI/UX, Backend/OpenAPI, DB/ADR, DevOps).
- [ ] QA frontend URL (S3/CloudFront) and PROD frontend URL (read-only).
- [ ] Swagger QA: `/swagger-ui/index.html`.
- [ ] Swagger PROD: `/swagger-ui/index.html` (to prove protection).
- [ ] Postman workspace (LOCAL/QA/PROD environments).
- [ ] Terminal SSH to QA EC2 (ready) + terminal for PROD read-only checks.
- [ ] MySQL client/console and MongoDB client/console (or admin UI).
- [ ] Browser DevTools (Network + Application/Storage) on demo tab.

### 2.2 Environment readiness
- [ ] Confirm QA and PROD URLs respond.
- [ ] Confirm at least one active property exists for scheduling.
- [ ] Confirm demo user credentials (Keycloak) and role scopes.
- [ ] Confirm test data prefix `DEMO-2026-12-10` for traceability.
- [ ] Disable VPN/proxy that may break CORS demo.

## 3. Exact Verification Commands (operator)

> Replace placeholders (`<...>`) with real QA/PROD values. Do not expose secrets in screenshots.

### 3.1 Local / repo sanity (before demo)
```powershell
cd "C:\Users\Gabriel\Desktop\Programación Web\Group project\WP_espacio_app"
git fetch --all
git checkout develop
git pull origin develop
git status
git log --oneline -5
```

### 3.2 Frontend local checks (if local fallback is needed)
```powershell
pnpm install
pnpm --filter @espacio/shell test
pnpm --filter @espacio/shell build
pnpm --filter @espacio/ui run build-storybook
```

### 3.3 AWS S3 static frontend verification (QA/PROD)
```bash
# List deployed static artifacts
aws s3 ls s3://<qa-frontend-bucket>/ --recursive --human-readable --summarize
aws s3 ls s3://<prod-frontend-bucket>/ --recursive --human-readable --summarize

# Verify index.html exists
aws s3 ls s3://<qa-frontend-bucket>/index.html
aws s3 ls s3://<prod-frontend-bucket>/index.html
```

### 3.4 EC2 + Docker verification (QA/PROD)
```bash
# SSH
ssh <ec2-user>@<qa-ec2-host>
# or: ssh <ec2-user>@<prod-ec2-host>

# Container status
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"

# API health (inside EC2 or via curl)
curl -i http://localhost:8080/actuator/health

# Logs (follow during demo action)
docker logs --tail=200 -f <backend-container-name>

# Resource usage snapshot
docker stats --no-stream
```

### 3.5 MySQL audit / soft-delete verification
```sql
-- Recent visits/bookings (example table names; adjust to actual schema)
SELECT id, property_id, visit_date, time_slot, status, created_at, updated_at, created_by, updated_by, deleted_at
FROM bookings
ORDER BY created_at DESC
LIMIT 10;

-- Soft-delete evidence (record still exists)
SELECT id, status, deleted_at, updated_by
FROM bookings
WHERE id = '<visit-or-booking-id>';
```

### 3.6 MongoDB audit / soft-delete verification
```javascript
// mongosh
use espacio;
db.domain_audit_logs.find().sort({ createdAt: -1 }).limit(5).pretty();
db.spatial_sheets.find({ propertyId: "<property-id>" }).sort({ updatedAt: -1 }).limit(5).pretty();
```

## 4. Live Demo Script (10-12 min)

### Step 1 — Context (1 min)
- Show Jira Sprint 3 tickets (BA-11/FE-17/BA-12) and develop branch state.
- State what is integrated vs. what is environment-dependent.

### Step 2 — Frontend validation (2 min)
- Open Visit Scheduling form.
- Submit invalid data (past date / bad email / missing property).
- Show Zod/RHF field-level errors and blocked submit.

### Step 3 — Offline-first sync (3 min)
- DevTools Network: set **Offline**.
- Submit valid visit request.
- Show queued/pending state (no crash/data loss).
- Set **Online** and show auto-sync/resumed mutation.

### Step 4 — API/security (2 min)
- Show Swagger QA request/response for visit endpoint.
- Show Swagger PROD protected (401/403 or restricted access).
- Mention strict CORS + JWT role enforcement.

### Step 5 — DB audit/soft-delete (2 min)
- Query MySQL/Mongo and show `created_at/updated_at/updated_by` and `deleted_at/status`.
- Explain no physical DELETE.

### Step 6 — Ops evidence (1-2 min)
- Show `docker ps`, `docker logs` (request trace), `docker stats` (resources).
- Show S3 object presence for frontend static artifacts.

## 5. Contingency Plan (if something fails)
- **No internet / unstable network:** use local dev + recorded evidence screenshots/video; explain offline queue logic with local test.
- **QA API down:** switch to local Docker compose + Postman LOCAL environment.
- **PROD access restricted:** show QA evidence and PROD protection screenshot/policy (expected for security).
- **DB client fails:** use pre-captured SQL/Mongo query outputs with timestamp.
- **TanStack Query FE-15 not merged yet:** demo FE-17 Phase A (GPWP-118: Zod+RHF+mock adapter) and show BA-11/FE-17 Phase B design + tests.
- **Time shortage:** prioritize AC-02, AC-05, AC-06, AC-08, AC-09.

## 6. Evidence Capture Checklist
- [ ] Screenshot: invalid form errors (Zod/RHF).
- [ ] Screenshot: offline queued mutation + online sync success.
- [ ] Screenshot: Swagger QA success and Swagger PROD protected.
- [ ] Screenshot: MySQL audit/soft-delete row.
- [ ] Screenshot: Mongo audit/log record.
- [ ] Screenshot: `docker logs` and `docker stats`.
- [ ] Screenshot: S3 listing / deployed frontend URL.
