# BA-12 — QA & PROD E2E Smoke Test Matrix (Sprint 3)

**Project:** ESPACIO (`RodARWx/WP_espacio_app`)  
**Jira:** GPWP-119 (BA-12)  
**Owner:** Ioshua Gabriel Rosero (BA/SM-QA)  
**Execution date (UTC):** 2026-12-10 (AWS smoke run; local doc update 2026-12-09/10 UTC)  
**Status:** Executed (infrastructure/security/frontend availability PASS; authenticated visit E2E blocked by missing JWT test credential in smoke context)

## 1. Objective
Validate the minimum end-to-end smoke coverage in QA and PROD for visit scheduling, security, audit/soft-delete, and offline synchronization.

## 2. Real Environments (AWS)
- **QA S3 Shell:** `http://espacio-qa-shell-339712839809.s3-website-us-east-1.amazonaws.com`
- **PROD S3 Shell:** `http://espacio-prod-shell-339712839809.s3-website-us-east-1.amazonaws.com`
- **ALB QA Base URL:** `http://espacio-alb-1496199032.us-east-1.elb.amazonaws.com:8080`
- **ALB PROD Base URL:** `http://espacio-alb-1496199032.us-east-1.elb.amazonaws.com`

## 3. Preconditions (actual)
- [x] QA ALB/backend reachable (`/actuator/health` UP).
- [x] PROD ALB/backend reachable (`/actuator/health` UP).
- [x] QA S3 shell reachable (HTTP 200).
- [x] PROD S3 shell reachable (HTTP 200).
- [x] QA OpenAPI confirms visits/properties endpoints deployed.
- [ ] JWT test credentials were not available in this terminal smoke context (no secrets stored/exposed).
- [ ] Redis lock 409 / authenticated create+delete E2E requires authenticated request (blocked in this run).

## 4. Smoke Test Matrix (real results)

| ID | Env | Area | Test Case | Steps (executed) | Expected Result | Actual Result (real) | Status | Evidence |
|---|---|---|---|---|---|---|---|---|
| SMK-01 | QA | Frontend/S3 | QA shell static availability | `curl -I http://espacio-qa-shell-339712839809.s3-website-us-east-1.amazonaws.com` | 200 OK, HTML | `HTTP/1.1 200 OK`, `Content-Type: text/html`, `Content-Length: 1092`, `Last-Modified: Thu, 10 Dec 2026 04:01:21 GMT`, `ETag: "f2e277dd9d45a2edd73b0cc334d79868"` (2026-12-10T04:13:38Z UTC) | PASS | curl -I |
| SMK-02 | PROD | Frontend/S3 | PROD shell static availability | `curl -I http://espacio-prod-shell-339712839809.s3-website-us-east-1.amazonaws.com` | 200 OK, HTML | `HTTP/1.1 200 OK`, `Content-Type: text/html`, `Content-Length: 1104`, `Last-Modified: Wed, 09 Dec 2026 16:01:06 GMT`, `ETag: "7e0ceda38affe64dee939e79f02f37f1"` (2026-12-10T04:13:39Z UTC) | PASS | curl -I |
| SMK-03 | QA | Backend Health | ALB/backend health QA | `curl -s -i http://espacio-alb-1496199032.us-east-1.elb.amazonaws.com:8080/actuator/health` | 200 UP | `HTTP/1.1 200`, body `{"status":"UP"}` (2026-12-10T04:13:43Z UTC) | PASS | curl |
| SMK-04 | PROD | Backend Health | ALB/backend health PROD | `curl -s -i http://espacio-alb-1496199032.us-east-1.elb.amazonaws.com/actuator/health` | 200 UP | `HTTP/1.1 200`, body `{"status":"UP"}` (2026-12-10T04:13:43Z UTC) | PASS | curl |
| SMK-05 | QA | Security/API | Protected properties endpoint rejects unauthenticated request | `curl -s -i http://espacio-alb-1496199032.us-east-1.elb.amazonaws.com:8080/api/v1/properties` | 401/403 | `HTTP/1.1 401`, `WWW-Authenticate: Bearer` (2026-12-10T04:13:47Z UTC) | PASS | curl |
| SMK-06 | QA | Security/API | Protected visit create rejects unauthenticated request | `POST /api/v1/visits` without JWT (JSON body with future slot) | 401/403 | `HTTP/1.1 401`, `WWW-Authenticate: Bearer` (2026-12-10T04:13:58Z UTC) | PASS | curl |
| SMK-07 | QA | API Contract | Visits/properties endpoints deployed (OpenAPI) | `GET /v3/api-docs` and inspect paths | Visits/properties paths present | `HTTP 200` OpenAPI JSON; paths include `/api/v1/properties`, `/api/v1/visits`, `/api/v1/visits/{visitId}`; security `bearerAuth` (2026-12-10T04:14:16Z UTC) | PASS | curl + JSON extract |
| SMK-08 | QA | Swagger | Swagger UI/docs accessible in QA | `curl -I /swagger-ui/index.html` and `/v3/api-docs` on QA `:8080` | Accessible per QA policy | Swagger UI `HTTP/1.1 200` (`text/html`), API docs `HTTP/1.1 200` (`application/json`, `Content-Length: 11969`) | PASS | curl -I |
| SMK-09 | PROD | Swagger Security | Swagger/OpenAPI protected in PROD | `curl -I /swagger-ui/index.html` and `/v3/api-docs` on PROD | 401/403/404 (not public) | Swagger UI `HTTP/1.1 401` (`WWW-Authenticate: Bearer`); API docs `HTTP/1.1 401` (`WWW-Authenticate: Bearer`) | PASS | curl -I |
| SMK-10 | QA | E2E Visits | Create visit (`POST /api/v1/visits`) returns 201 + audit | Requires JWT + valid propertyId | 201 + visitId + audit (`createdAt/updatedAt/updatedBy/recordStatus`) | Not executed: endpoint requires Bearer JWT; no test credentials available in smoke context. Contract confirmed in OpenAPI. | BLOCKED (auth credential) | OpenAPI + 401 evidence |
| SMK-11 | QA | Redis Lock | Duplicate same slot returns 409 conflict | Requires authenticated create twice same `propertyId+slotStartAt+slotEndAt` | 409 Conflict (Redis lock / overlap guard) | Not executed: depends on authenticated create (SMK-10). PR #37 merged in develop; QA deploy promotion must include it. | BLOCKED (depends on SMK-10) | PR #37 merged / QA auth gate |
| SMK-12 | QA | Soft Delete | DELETE visit + GET returns 410/GONE (logical delete) | Requires authenticated create then delete/get | 410 Gone or deleted status with `deletedAt` | Not executed: depends on authenticated create (SMK-10). Contract present in OpenAPI/controller. | BLOCKED (depends on SMK-10) | OpenAPI + PR #39 merged |
| SMK-13 | QA | Frontend/Form | Zod+RHF validation blocks invalid submit | Browser manual check on QA shell `/visits` | Field errors shown; no API call sent | Not executed via terminal; validated by automated tests in repo (`visitScheduling.test.tsx`, 21/21 PASS). Manual browser screenshot recommended after deploy. | PENDING MANUAL | local tests/build PASS |
| SMK-14 | QA | Offline Sync | Offline mutation queued then sync on reconnect | Browser DevTools offline/online on `/visits` | Queued offline then sync/resume | Not executed via terminal; validated by automated tests (`visitScheduling.offline.test.tsx`, `networkMode: offlineFirst`, resume on reconnect). Manual browser evidence recommended. | PENDING MANUAL | local tests PASS |
| SMK-15 | PROD | Frontend/Form + Offline | PROD `/visits` form validation/offline UX | Manual browser check on PROD shell after promotion | Same as QA | Pending PROD promotion containing latest shell (PR #43/#45 + this fix). S3 PROD currently serves previous build (Last-Modified 2026-12-09 16:01:06 GMT). | PENDING PROMOTION | S3 header evidence |
| SMK-16 | QA/PROD | Ops | Docker logs/stats/containers health | SSH/SSM to host + `docker ps/logs/stats` | Healthy containers, no fatal errors | Not executable from local terminal (no SSH/SSM credentials). ALB health endpoints are UP in both envs. | BLOCKED (infra access) | ALB health 200 UP |

## 5. Evidence Summary (raw)
- **QA S3 HEAD (200):** `Server: AmazonS3`, `Date: Thu, 10 Dec 2026 04:13:39 GMT`, `Last-Modified: Thu, 10 Dec 2026 04:01:21 GMT`, `ETag: "f2e277dd9d45a2edd73b0cc334d79868"`, `Content-Type: text/html`.
- **PROD S3 HEAD (200):** `Server: AmazonS3`, `Date: Thu, 10 Dec 2026 04:13:39 GMT`, `Last-Modified: Wed, 09 Dec 2026 16:01:06 GMT`, `ETag: "7e0ceda38affe64dee939e79f02f37f1"`, `Content-Type: text/html`.
- **QA health (200):** `{"status":"UP"}` (`/actuator/health`, 2026-12-10T04:13:43Z).
- **PROD health (200):** `{"status":"UP"}` (`/actuator/health`, 2026-12-10T04:13:43Z).
- **QA protected GET /api/v1/properties (401):** `WWW-Authenticate: Bearer`.
- **QA protected POST /api/v1/visits (401):** `WWW-Authenticate: Bearer`.
- **QA Swagger UI (200):** `/swagger-ui/index.html` content-type `text/html`.
- **QA OpenAPI (200):** `/v3/api-docs` content-type `application/json`; includes `/api/v1/visits`, `/api/v1/visits/{visitId}`, `/api/v1/properties`; bearerAuth security.
- **PROD Swagger UI (401):** protected, `WWW-Authenticate: Bearer`.
- **PROD OpenAPI (401):** protected, `WWW-Authenticate: Bearer`.

## 6. Defect / Risk Log
| Defect ID | Env | Related SMK | Severity | Description | Owner | Status |
|---|---|---|---|---|---|---|
| RSK-BA12-001 | QA/PROD | SMK-10/11/12 | Medium | Authenticated E2E (create/409/soft-delete) could not be executed from terminal because JWT test credentials are not available in this smoke context. Security control was verified (401). | DevOps/QA/BE | OPEN (needs authenticated QA run) |
| RSK-BA12-002 | PROD | SMK-15 | Low | PROD S3 shell last-modified is 2026-12-09 16:01:06 GMT (older build). Promote latest `develop/qa` shell after PR merge/deploy. | DevOps | OPEN |
| RSK-BA12-003 | QA/PROD | SMK-16 | Low | Docker logs/stats not accessible without SSH/SSM; ALB health is UP. | DevOps | OPEN |

## 7. Sign-off
- **BA/SM-QA:** Ioshua Gabriel Rosero — 2026-12-10 (UTC) — Result: **PARTIAL PASS / BLOCKED FOR AUTHENTICATED E2E** (infra + security + availability PASS)
- **Tech Lead / Architecture:** ____________________  Date: __________
- **DevOps/QA Support:** ____________________  Date: __________

## 8. Notes
- No secrets, tokens, or private credentials were exposed in evidence.
- The 401 responses confirm JWT protection is active on protected API endpoints in QA/PROD.
- To close SMK-10/11/12: run an authenticated QA session (Keycloak token), create a visit, repeat same slot for 409, then DELETE and GET for 410/deletedAt evidence.
