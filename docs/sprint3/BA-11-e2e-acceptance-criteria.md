# BA-11 — E2E Technical Acceptance Criteria (Sprint 3)

**Project:** ESPACIO (`RodARWx/WP_espacio_app`)  
**Jira:** GPWP-117 (BA-11)  
**Author role:** BA/SM-QA (Ioshua Gabriel Rosero)  
**Date:** 2026-12-06  
**Status:** Draft for Sprint 3 execution

## 1. Purpose
Define verifiable end-to-end (E2E) acceptance criteria for the Sprint 3 demo flow (Properties + Visit Scheduling + Security + Audit/Soft-Delete + Offline Sync), including the exact evidence expected in QA/PROD.

## 2. Scope
In scope:
- Public/property discovery and visit scheduling flow.
- Frontend form validation (Zod + React Hook Form).
- Offline-first mutation behavior (TanStack Query) once FE-15/FE-17 (GPWP-118 Phase B) is integrated.
- API/DB behavior: Redis visit lock (10 minutes), audit fields, soft-delete.
- Security controls: JWT (Keycloak), strict CORS, Swagger protected in PROD.
- Operational evidence: `docker logs` and `docker stats` on EC2.

Out of scope:
- Final production UX polish beyond Sprint 3 scope.
- Full multi-region HA/auto-scaling (deferred per project plan).

## 3. Test Environments and References
| Item | Reference |
|---|---|
| Repo | `RodARWx/WP_espacio_app` (branch strategy: `feature/* -> develop -> qa -> main`) |
| API contract | `packages/contracts/postman/` and OpenAPI contract (`/v3/api-docs`, Swagger UI) |
| QA API Swagger | `https://<qa-api-domain>/swagger-ui/index.html` (or local/QA equivalent) |
| PROD API Swagger | `https://<prod-api-domain>/swagger-ui/index.html` (must be protected) |
| Frontend QA | S3/CloudFront static deployment (DEVOPS-27) |
| Auth | Keycloak realm/clients (OIDC + PKCE, JWT roles/scopes) |

## 4. Global Entry Criteria
- [ ] FE-15 merged (Zustand + TanStack Query base/persistence).
- [ ] FE-16 merged (Shell connected to live API Gateway QA/PROD).
- [ ] FE-17 merged (GPWP-118: visit form + offline sync).
- [ ] BE-20 merged (audit + soft-delete fields in MySQL/Mongo).
- [ ] BE-21 merged (live CRUD endpoints for properties and visits).
- [ ] BE-22 merged (JWT, strict CORS, Swagger protected in PROD).
- [ ] BE-23 merged (Redis 10-minute visit lock + Postman workspace sync).
- [ ] DEVOPS-26/27/28 merged (CI/CD, S3/EC2 deploy, tag/release).
- [ ] QA/PROD environments reachable and seeded with at least one active property.

## 5. E2E Acceptance Criteria (Given / When / Then)

### AC-01 — Property selection (existing property only)
**Given** an authenticated/authorized user is on the Visit Scheduling screen  
**And** active properties exist in the catalog  
**When** the user opens the property selector  
**Then** the UI shows existing properties (by ID/label)  
**And** the user cannot submit a free-text property value  
**And** submitting without selecting a property shows the validation error "Select an existing property".

### AC-02 — Visit form validation (Zod + React Hook Form)
**Given** the Visit Scheduling form is displayed  
**When** the user submits invalid data (empty property, past date, invalid email, invalid phone, name < 3 chars, notes > 300 chars)  
**Then** the form blocks submission  
**And** field-level error messages are shown for each invalid field  
**And** no API mutation request is sent.

### AC-03 — Valid visit scheduling request (happy path)
**Given** the user selects an existing property and enters valid values (`visitDate` future, valid `timeSlot`, valid contact data)  
**When** the user submits the form  
**Then** the frontend sends the expected contract `POST /api/v1/visits` (through API Gateway)  
**And** the backend returns success (201/200 as contract defines) with visit ID/status  
**And** the UI shows a confirmation state including property/date/time slot.

### AC-04 — Redis 10-minute visit lock (concurrency control)
**Given** property `P` and slot `S` are available  
**When** User A submits a visit request for `P/S`  
**Then** backend creates/acquires Redis lock key `lock:visit:{propertyId}:{slotId}` with TTL 600 seconds (`NX EX 600`)  
**And** the slot is marked as temporarily locked/pending.  

**Given** User A already holds/triggered the lock for `P/S`  
**When** User B submits the same `P/S` before TTL expiration  
**Then** backend rejects the conflicting request with `409 Conflict` (or contract-defined conflict response)  
**And** no duplicate active booking is created.

### AC-05 — Offline-first mutation and auto-sync (TanStack Query)
**Given** the user is authenticated and has loaded the visit form  
**And** browser network is set to Offline (DevTools)  
**When** the user submits a valid visit request  
**Then** the mutation is queued/persisted locally (`networkMode: 'offlineFirst'`, persisted cache)  
**And** the UI shows pending/offline-queued state (no data loss after refresh).

**Given** a pending offline mutation exists  
**When** network connectivity returns (Online)  
**Then** TanStack Query resumes paused mutations and syncs automatically  
**And** the request succeeds (or surfaces a server conflict/error) without manual re-entry.

### AC-06 — Audit trail and soft-delete in MySQL/MongoDB
**Given** a record is created/updated/deleted through the API  
**When** the auditor inspects MySQL/MongoDB  
**Then** audit fields are present (`created_at`, `updated_at`, `created_by/user_id`, `updated_by` as applicable)  
**And** delete operations do not physically remove the record  
**And** soft-delete fields are set (`deleted_at` and/or `status=INACTIVE/CANCELLED`)  
**And** active queries exclude soft-deleted records by default.

### AC-07 — Security: JWT + strict CORS
**Given** a protected API endpoint  
**When** a request is sent without JWT or with invalid/expired JWT  
**Then** API returns `401 Unauthorized`.  

**Given** an authenticated user without required role/scope  
**When** they call a restricted endpoint  
**Then** API returns `403 Forbidden`.  

**Given** a browser request from a non-allowed origin  
**When** preflight/request is evaluated  
**Then** CORS policy blocks it (no permissive wildcard in QA/PROD).

### AC-08 — Swagger/OpenAPI exposure policy
**Given** QA environment  
**When** an authorized tester opens Swagger UI  
**Then** `/swagger-ui/index.html` and `/v3/api-docs` are available for testing (per QA policy).  

**Given** PROD environment  
**When** an unauthenticated or unauthorized user tries to access Swagger/OpenAPI docs  
**Then** access is denied/protected per Spring Security policy  
**And** API functionality remains available only through authorized endpoints.

### AC-09 — Operational evidence (EC2/Docker)
**Given** QA/PROD containers are running  
**When** the operator runs `docker logs` and `docker stats`  
**Then** logs show request handling without fatal errors for the tested flow  
**And** stats show container health/resource usage evidence captured for the demo.

## 6. Evidence Required (per AC)
- Screenshot/video: UI validation errors and successful submit.
- Screenshot: DevTools Network offline/online and queued mutation sync.
- API evidence: Postman/Swagger request-response (status, payload).
- DB evidence: MySQL/Mongo record showing audit + soft-delete fields.
- Infra evidence: S3 static site URL, EC2 deployment context, `docker logs`, `docker stats`.
- Security evidence: 401/403/CORS rejection and Swagger PROD protection.

## 7. Exit Criteria
- All AC-01..AC-09 pass in QA.
- Critical smoke subset passes in PROD (as approved).
- No P0/P1 open defect for booking integrity, auth, or data loss.
- Evidence attached to Jira/Confluence and demo runbook completed.
