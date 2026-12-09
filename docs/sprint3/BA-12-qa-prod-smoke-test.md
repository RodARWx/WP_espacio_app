# BA-12 — QA & PROD E2E Smoke Test Matrix (Sprint 3)

**Project:** ESPACIO (`RodARWx/WP_espacio_app`)  
**Jira:** GPWP-119 (BA-12)  
**Owner:** Ioshua Gabriel Rosero (BA/SM-QA)  
**Date:** 2026-12-06  
**Status:** Ready to execute (pending QA/PROD deployment and dependency merges)

## 1. Objective
Validate the minimum end-to-end smoke coverage in QA and PROD for visit scheduling, security, audit/soft-delete, and offline synchronization.

## 2. Preconditions
- [ ] QA deployed with latest `develop` integration.
- [ ] PROD deployed with approved release candidate.
- [ ] Test user credentials available (Tenant / Host / Admin as needed).
- [ ] At least one active property exists.
- [ ] Postman environments LOCAL/QA/PROD configured.
- [ ] Access to logs/DB for evidence (read-only in PROD).

## 3. Smoke Test Matrix (execute and fill)

| ID | Env | Area | Test Case | Steps (summary) | Expected Result | Actual Result | Status (PASS/FAIL/BLOCKED) | Evidence |
|---|---|---|---|---|---|---|---|---|
| SMK-01 | QA | Frontend/Form | Zod+RHF validation blocks invalid visit submit | Open form, submit empty/past/invalid fields | Field errors shown; no API call sent |  |  | Screenshot + DevTools |
| SMK-02 | QA | API/Visits | Valid visit scheduling creates pending/confirmed visit | Submit valid form with existing property | 201/200 response; visit ID returned |  |  | Postman/Swagger |
| SMK-03 | QA | Redis Lock | Concurrent same slot is rejected | Submit same property+date+slot from two sessions | First accepted/locked; second gets 409 conflict |  |  | API responses + logs |
| SMK-04 | QA | Offline Sync | Offline mutation syncs on reconnect | Network offline, submit valid visit, go online | Mutation queued then auto-synced successfully |  |  | DevTools video/screenshot |
| SMK-05 | QA | DB Audit | Audit fields persisted on create/update | Query MySQL/Mongo after create/update | created_at/updated_at/by fields present |  |  | SQL/Mongo output |
| SMK-06 | QA | Soft Delete | Logical delete preserves record | Delete/cancel visit/property via API | Record remains with deleted_at/status; excluded from active list |  |  | SQL/Mongo output |
| SMK-07 | QA | Security | JWT/CORS enforcement | Call protected endpoint without token / wrong origin | 401/403 or CORS block as expected |  |  | Postman/browser evidence |
| SMK-08 | QA | Swagger | Swagger QA available for testing | Open `/swagger-ui/index.html` and `/v3/api-docs` | Accessible per QA policy |  |  | Screenshot |
| SMK-09 | QA | Ops | Container health/logs/resources | Run `docker ps`, `docker logs`, `docker stats` | Containers healthy, no fatal errors |  |  | Terminal screenshot |
| SMK-10 | PROD | Frontend/Form | Zod+RHF validation works in PROD | Submit invalid form | Field errors shown; no API call sent |  |  | Screenshot |
| SMK-11 | PROD | API/Visits | Valid visit scheduling works in PROD | Submit valid request | Success response; visit visible |  |  | Postman/Swagger |
| SMK-12 | PROD | Redis Lock | Conflict on double booking in PROD | Repeat same slot booking | 409 conflict, no duplicate active booking |  |  | API responses |
| SMK-13 | PROD | Offline Sync | Offline mutation sync in PROD | Offline submit then reconnect | Auto-sync completes successfully |  |  | DevTools evidence |
| SMK-14 | PROD | Audit/Soft Delete | Audit and logical delete verified in PROD | Query DB after update/delete | Audit fields present; no physical delete |  |  | DB evidence (masked) |
| SMK-15 | PROD | Swagger Security | Swagger/OpenAPI protected in PROD | Open `/swagger-ui` unauthenticated | Access denied/protected |  |  | Screenshot |
| SMK-16 | PROD | Ops | Logs/stats healthy after smoke | `docker logs --tail=200`, `docker stats --no-stream` | No fatal errors; stable resources |  |  | Terminal screenshot |

## 4. Defect Log (if any)
| Defect ID | Env | Related SMK | Severity | Description | Owner | Status |
|---|---|---|---|---|---|---|
|  |  |  |  |  |  |  |

## 5. Sign-off
- **BA/SM-QA:** ____________________  Date: __________  Result: PASS / FAIL / BLOCKED
- **Tech Lead / Architecture:** ____________________  Date: __________
- **DevOps/QA Support:** ____________________  Date: __________

## 6. Notes
- Do not expose secrets, tokens, or private IPs in evidence.
- Mask PII in screenshots (emails/phones) when possible.
- If PROD execution is restricted, mark PROD cases as BLOCKED with reason and attach QA evidence.
