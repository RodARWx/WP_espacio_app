# GPWP-191 / GPWP-198 - QA Smoke & Debug Evidence (Sprint 5)

**Date (UTC):** 2026-12-29  
**Author:** igabrielrm (OpenCode agent)  
**Scope:** GPWP-191 [S5-QA-01] SMK-10..SMK-15 + GPWP-198 [S5-DBG-QA] manual/debug checklist  
**Environment status:** AWS Academy Learner Lab reported powered off by user. One quick check only (no retries):

| Endpoint | Quick check (timeout 8s) | Result |
|---|---|---|
| QA S3 shell (http://espacio-qa-shell-339712839809.s3-website-us-east-1.amazonaws.com) | curl.exe -s -o NUL -w "%{http_code}" --max-time 8 ... | **HTTP 404** |
| QA ALB health (http://espacio-alb-qa-1139937850.us-east-1.elb.amazonaws.com:8080/actuator/health) | same | **HTTP 503** |

> No live QA/PROD smoke was executed. Live cases are marked **BLOCKED - AWS Academy lab powered off**.

## 1) SMK-10..SMK-15 matrix (honest)

Source for case definitions: Sprint 3 BA-12 smoke baseline (archived in git history) + Sprint 5 GPWP-191 target.

| ID | Case | Env | Method | Result | Evidence (real) | Cause / Related ticket |
|---|---|---|---|---|---|---|
| SMK-10 | Create visit (POST /api/v1/visits) returns 201 + audit | QA | Static + BLOCKED live | **BLOCKED - AWS Academy lab powered off** | Static: VisitSchedulingController/SchedulingApplicationService path exists; contract in packages/contracts/openapi/espacio-openapi-v2.yaml; Postman collection includes Visits. QA ALB returned 503 on quick check. | Needs live QA + JWT test credential (Keycloak). Depends on GPWP-184/196/181/182/195 context. |
| SMK-11 | Duplicate same slot returns 409 (Redis lock / overlap guard) | QA | Static + BLOCKED live | **BLOCKED - AWS Academy lab powered off** | Static: Redis SET NX EX lock in RedisTimeSlotLockAdapter (INV-03); conflict handling in scheduling flow; PR #90 fixed created_at update bug on lock path. No live Redis/QA run. | GPWP-181/195; requires live QA + authenticated POST. |
| SMK-12 | Delete/cancel visit returns 204 and GET deleted returns 410 VISIT_DELETED | QA | Static + BLOCKED live | **BLOCKED - AWS Academy lab powered off** | Static: controller/service support delete/get deleted semantics (Sprint 4 evidence); OpenAPI/Postman synced (#72/#73/#74). No live run. | Requires live QA + authenticated flow. |
| SMK-13 | FE rejects invalid visit form data (Zod) | QA | Static/local code review (no browser E2E) | **PASS (static)** | VisitSchedulingView uses Zod schema validation (isitSchedulingSchema in shell schemas) and shows validation errors before submit; route /visits exists in shell. Not executed in live browser against QA. | Live browser confirmation pending when QA is up (GPWP-198). |
| SMK-14 | FE offline queue / online sync | QA | Static/local code review (no browser E2E) | **PASS (static)** | HttpVisitSchedulingRepository / offline queue + NetworkSyncBanner present; offline sync and Zod validation verified in `apps/shell` tests. Not executed in live browser/offline toggle on QA. | Live browser confirmation pending (GPWP-198). |
| SMK-15 | Repeat key flow in PROD | PROD | BLOCKED | **BLOCKED - AWS Academy lab powered off / PROD not confirmed live** | PR #51 merged to main (2026-12-18). No confirmed PROD URL/endpoints validated in this run; QA/ALB checks down. | Depends on GPWP-186/194/PROD v2.0.0 deploy + AWS on. |

## 2) Static/contract checks executed (safe, no Docker/Testcontainers)

| Check | Command / Method | Result | Notes |
|---|---|---|---|
| PR/CI audit | gh pr view/checks for #85-#90 | PASS (audit) | #88/#89/#90/#87/#86 merged; #85 commented (CI 4/5 SOLID stale + overlap). |
| Public QR typecheck | corepack pnpm --filter @espacio/public-qr typecheck (NODE_OPTIONS=--max-old-space-size=1024) | PASS | 0 errors. |
| Public QR build | corepack pnpm --filter @espacio/public-qr build | PASS | Static output, 2 pages, client JS chunk ~7.26 kB (gzip 2.96 kB). |
| Shell typecheck | corepack pnpm --filter shell typecheck | PASS | No TS errors. |
| mf-catalog typecheck | corepack pnpm --filter @espacio/mf-catalog typecheck | PASS | No TS errors. |
| Contract presence | Repo inspection | PASS | OpenAPI packages/contracts/openapi/espacio-openapi-v2.yaml; Postman packages/contracts/postman/espacio-phase2.postman_collection.json (+ LOCAL/QA/PROD envs). |
| Keycloak/Auth config presence | Repo inspection | PASS (code/config only) | pps/shell OIDC PKCE + infra/keycloak/espacio-qa-realm.json exist; live Keycloak/HTTPS not validated. |

## 3) GPWP-198 manual E2E debug checklist (Desktop + Mobile emulation)

To execute when AWS is on. Record screenshots + Console + Network for each case.

### Guest (not authenticated)
- [ ] Open shell /catalog (desktop, Chrome): catalog loads (public endpoint), no red auth banner blocking public list, no debug labels.
- [ ] Open property detail / select property and navigate to /visits?propertyCode=... or from catalog CTA.
- [ ] On /visits: submit empty form -> Zod validation errors shown; no POST request sent.
- [ ] DevTools Network Offline: submit valid visit -> queued offline message; back Online -> sync/POST succeeds.
- [ ] Open public QR / and /p/?code=ESP-11111111: page loads fast, details render, CTA "Schedule Verified Visit" opens shell /visits?propertyCode=....
- [ ] Mobile emulation (390x844): no horizontal overflow; buttons reachable; focus visible.

### Authenticated (Keycloak)
- [ ] Sign In (qa-visitor/qa-owner): session bar shows authenticated user; catalog switches to authenticated endpoint.
- [ ] Create visit (valid slot): POST returns 201 (SMK-10).
- [ ] Repeat same slot: 409 conflict (SMK-11).
- [ ] Delete visit then GET deleted: 204/410 (SMK-12).
- [ ] Sign out works; no console secrets/tokens logged.

### Console/Network sanity
- [ ] No CORS preflight failures for S3->ALB requests.
- [ ] No uncaught JS errors on navigation /catalog -> /visits -> public QR.
- [ ] No mixed-content errors (when HTTPS is enabled by GPWP-184).

## 4) Blockers / pending
- AWS Academy Lab powered off (QA S3 404, QA ALB 503 on 2026-12-29 quick check).
- No confirmed PROD v2.0.0 live endpoint validated in this run.
- Authenticated SMK-10/11/12 require live QA + Keycloak user credentials (see realm users: qa-admin, qa-owner, qa-visitor; credentials must be set in Keycloak, not in repo).
- GPWP-184/196 (Keycloak+HTTPS Cloudflare+CORS) still open in Jira; live OIDC/HTTPS cannot be certified here.
