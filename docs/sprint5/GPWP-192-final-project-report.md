# GPWP-192 - Final Project Report (Sprint 5 Draft)

**Project:** ESPACIO (RodARWx/WP_espacio_app)  
**Date (UTC):** 2026-12-30  
**Author:** igabrielrm (OpenCode agent)  
**Status:** Sprint 5 consolidated draft (UTF-8). Live QA/PROD evidence pending (AWS Academy lab off). PR #95 merged (2026-12-30); PR #97 open for review.

## 1. Objective
Deliver the Sprint 5 closure package for ESPACIO: consolidate implementation evidence, QA/debug status, and the 26 Mandatory + 1 Optional requirement traceability matrix, and provide a final project report for defense.

## 2. Scope
- Frontend: apps/shell, apps/mf-catalog, apps/public-qr (UX polish + functional flow).
- QA/debug: SMK-10..SMK-15 static/contract evidence and manual debug checklist (GPWP-191/198).
- Backend/contracts touched in Sprint 5 context: public catalog/QR endpoint, CORS headers, scheduling created_at fix (GPWP-181/#90), wrappers (GPWP-189).
- Documentation/reporting: this report + SMK evidence (docs/sprint5/GPWP-191-198-smoke-debug-matrix.md).
- Out of scope / not claimed as completed: live QA/PROD certification while AWS Academy Lab is powered off; Keycloak+HTTPS production enablement (GPWP-184/196); PROD v2.0.0 deployment evidence.

## 3. Theoretical Framework
- Hexagonal architecture (ports/adapters) in backend and frontend repositories.
- SOLID + Clean Architecture for maintainability and testability.
- OIDC/PKCE for SPA authentication (Keycloak-ready shell integration).
- Static-first QR public portal (Astro static build) + API-driven public property lookup.
- Quality gates: CI lint/build/tests/SOLID/OWASP checks; contract-first artifacts (OpenAPI/Postman).

## 4. Implementation (real Sprint 5 evidence)

| Area | Evidence (real) | Status |
|---|---|---|
| PR #51 (GPWP-107) merged | Sprint 3 platform baseline promoted to `main` | MERGED (2026-12-18, by @JuanGuevara90) |
| PRs #86-#90 merged | ALB alignment (#86), SM release/demo docs (#87), public catalog+QR flow (#88), wrappers (#89), `time_slots.created_at` fix (#90) | MERGED into `develop` (2026-12-29) |
| PR #91 (GPWP-193) merged | UX/token consistency polish (public-qr palette alignment, copy cleanup, Register visible) | MERGED (2026-12-30) |
| PR #92 (GPWP-191/198) merged | SMK matrix + manual debug checklist + static checks | MERGED (2026-12-30) |
| PR #93 (GPWP-192) merged | Final Project Report draft (this document base) | MERGED (2026-12-30) |
| PR #94 (GPWP-190) merged | Playwright E2E stabilization in CI/CD | MERGED (2026-12-30) |
| PR #95 (GPWP-190) merged | E2E selector update for Sign In label | MERGED (2026-12-30) |
| PR #96 (GPWP-197) merged | Manual browser and wrapper debug evidence | MERGED (2026-12-30) |
| PR #85 (GPWP-177) | Unified MFE views/design system | CLOSED / NOT MERGED (SOLID gate stale failure 4/5 + overlap/conflict with #88) |

### 4.1 Astro public-qr finding (real)
- apps/public-qr uses **Astro 5** with output: "static" (apps/public-qr/astro.config.mjs).
- Routes: / directory and /p/index.astro detail page (query-param based ?code=); index script redirects /p/<code> to /p/?code=<code> for S3 error-document fallback.
- Data flow: client-side fetch to GET /api/v1/public/properties (directory) and .../api/v1/public/properties/{code} (detail) via HttpQrListingRepository.
- QR dynamic support: works for newly created properties **without rebuild** (runtime fetch), provided QR points to deployed public-qr host /p/<code> or /p/?code=<code> and backend has the property.
- Visit CTA: links to ${PUBLIC_SHELL_URL}/visits?propertyCode=... (depends on PUBLIC_SHELL_URL being set at build/deploy).
- Build evidence: corepack pnpm --filter @espacio/public-qr build PASS (static, 2 pages, client JS chunk ~7.26 kB gzip 2.96 kB). Not zero-JS (small hydration script), but lightweight.

### 4.2 Keycloak finding (real)
- Keycloak/OIDC **exists in code/config**: apps/shell/src/auth/keycloakOidc.ts (PKCE), AuthSessionBar, useShellStore, envs in apps/shell/.env.example (auth-qa.espacio.app, realm espacio-qa, client espacio-web-qa), infra/keycloak/espacio-qa-realm.json + docker-compose.
- Live QA/PROD Keycloak/HTTPS **not validated** in this run (AWS off; GPWP-184/196 open). Do not claim production OIDC is fully operational.

## 5. Requirements (26 Mandatory + 1 Optional) - Traceability Matrix

**Official source:** Confluence `02. Business Requirements & Discovery (BA)` (GPWP space), Section 4 "Proposal Feedback & Practical Requirements Gap Matrix" + Section 5 "QA & PROD Environment Acceptance Checklist" (26 Mandatory + 1 Optional). Cross-checked with `docs/sprint5/S5-SM-02-release-gate-and-26-req-checklist.md`.

Legend: **PASS/DONE** = demonstrated in code/CI/docs now. **PARTIAL** = implemented/partially evidenced but missing live QA/PROD proof. **PENDING (AWS lab off)** = requires live QA/PROD runtime evidence. **NOT EVIDENCED** = no real implementation proof found in this audit.

| # | Type | Practical Requirement (official) | Evidence (real) | Status | Notes / Gap |
|---|---|---|---|---|---|
| 1 | M | Unified Mono Repo across QA & PROD | Single repo with `apps/`, `packages/`, `infra/`, `docs/`; pnpm/turbo + Maven modules; CI workflows. | PASS/DONE | Structure evidenced; PROD runtime not revalidated live on 2026-12-29. |
| 2 | M | 1 Backend (Java Spring Boot) + 1 Frontend (ReactJS Web) | `apps/backend` (Spring Boot 3/Java 21) + `apps/shell` React/Vite. | PASS/DONE | Core stack present. |
| 3 | M | Web, Mobile, Desktop + Roles & Permissions (RBAC) | Web shell; mobile/desktop apps present; PR #89 merged (wrappers). RBAC in backend/gateway security config. | PARTIAL | Wrappers/code present; full RBAC role E2E on live QA/PROD pending (AWS off). |
| 4 | M | Microfrontends architecture in QA & PROD | `apps/shell` + `apps/mf-*`; shell loads `mf_catalog` remote with fallback (#88/#91). | PARTIAL | MF architecture implemented; QA/PROD live MF loading not revalidated on 2026-12-29. |
| 5 | M | Cloudflare + Keycloak + strict CORS policy | Keycloak OIDC PKCE code/config in shell; CORS headers/config in backend/gateway; Cloudflare docs/config present. | PARTIAL | Code/config present; HTTPS/Cloudflare/Keycloak live QA/PROD pending (GPWP-184/196). |
| 6 | M | AWS + PaaS (Strapi/Contentful/Supabase) | AWS deploy workflows/infra docs/S3+ALB references exist. | PARTIAL | AWS artifacts exist; no PaaS (Strapi/Contentful/Supabase) integration evidence found. QA/PROD live check blocked (AWS off). |
| 7 | M | Stripe / PayPal payment gateway | No Stripe/PayPal runtime flow evidenced in audited code paths. | NOT EVIDENCED | No real gateway implementation proof. |
| 8 | M | Unit, Functional, E2E & Load Testing (FE & BE) in GitHub Actions | CI: Lint/Build, SOLID gate, Unit Tests, Docker build, OWASP repo scan; Playwright E2E stabilization PR #94 merged, login selector update PR #95 merged (2026-12-30). | PARTIAL | Unit/functional/E2E scaffolding present; full 4-gate + load tests not fully evidenced. |
| 9 | M | Docker + DockerHub registry (QA & PROD) | Dockerfiles/compose + CI docker build verification + CD workflows. | PARTIAL | Docker build evidence present; live QA/PROD image promotion/runtime not revalidated. |
| 10 | M | Design Principles (>=4: SOLID, DRY, KISS, GRASP) & Architectures mapping | SOLID checklist/gate in PRs/CI; hexagonal/MVVM structure in code. | PARTIAL | SOLID evidenced; explicit DRY/KISS/GRASP defense mapping not consolidated. |
| 11 | M | DBs >=4 incl. 1 Cache + 1 Document | MySQL (Flyway/JPA), MongoDB (audit), Redis (lock) evidenced. 4th vector DB not evidenced in runtime. | PARTIAL | 3 DBs evidenced; 4th vector DB runtime evidence missing. |
| 12 | M | API Gateway in QA & PROD | `apps/api-gateway` exists; security/routing config present. | PARTIAL | Gateway code exists; live QA/PROD traffic-through-gateway proof pending/inconsistent with historical direct-ALB notes. |
| 13 | M | Load Balancer in QA & PROD | ALB/infra docs and scripts present (`infra/aws`, ALB refs). | PARTIAL | Infra artifacts present; no live LB/failover demonstration (AWS off). |
| 14 | M | >=3 communication methods incl. REST (REST/Webhooks/WebSockets/GraphQL/gRPC) | REST endpoints evidenced. Webhook/WS/GraphQL runtime completeness not fully proven. | PARTIAL | REST evidenced; 3rd method not fully proven in runtime. |
| 15 | M | >=2 Architectures (Hexagonal + MVVM/MVC) | Hexagonal backend structure + frontend MVVM-like separation (views/hooks/stores/adapters). | PASS/DONE | Both architecture styles evidenced in code structure. |
| 16 | M | Monitoring & Alerting (Sentry.io + Site24x7) | No live Sentry/Site24x7 alert evidence captured in this run. | NOT EVIDENCED | No live monitoring/alert screenshots or runtime proof. |
| 17 | M | High Availability (HA) multi-replica/failover | Related to #13 infra; no live failover test evidence. | PARTIAL | Design/artifacts only; failover proof pending. |
| 18 | M | Documentation & Git (Swagger, Conventional Commits, PRs, README) | OpenAPI + README/docs + PR history + conventional commits. | PASS/DONE | Evidenced by repo artifacts and PR history. |
| 19 | M | Use LLM or VLM | No runtime LLM/VLM feature evidenced in audited app flow. | NOT EVIDENCED | No implementation proof found. |
| 20 | M | n8n Automation | `infra/n8n` exists; no live workflow evidence tied to QA/PROD events. | PARTIAL | Infra folder exists; execution evidence missing. |
| 21 | M | RAG | No RAG pipeline/runtime evidence found. | NOT EVIDENCED | Missing implementation proof. |
| 22 | M | Astro public site in QA & PROD | `apps/public-qr` Astro static app implemented and built; deploy workflows include public-qr. | PARTIAL | Implementation/build proven; QA/PROD live URL verification PENDING (AWS lab off). |
| 23 | M | SDD & ODD | OpenAPI contracts, PR gates, structured logs/audit trail, docs/runbooks. | PARTIAL | Practices evidenced partially; full ODD telemetry proof pending. |
| 24 | M | WebAssembly (.wasm) module in QA & PROD | `packages/wasm-spatial` exists in repo. | PARTIAL | Package exists; no live QA/PROD/browser execution evidence captured. |
| 25 | M | Embeddings Architecture | No embedding pipeline/vector indexing runtime evidence found. | NOT EVIDENCED | Missing implementation proof. |
| 26 | M | Implement OWASP Top 10 controls | OWASP repo scan workflow/gate in CI; security headers/CORS/JWT controls in code. | PARTIAL | Baseline controls/scans evidenced; full OWASP Top 10 verification report pending. |
| Opt 1 | O | SSR, SSG, ISR & CSR (Next.js) | Astro static output exists for public QR; no Next.js 4-mode implementation proof. | NOT EVIDENCED / PARTIAL (static only) | Only static Astro output evidenced. |

**Re-sync note:** Matrix rows #8 (CI/CD testing pipeline), #16 (Monitoring & Alerting: Sentry.io + Site24x7) and #20 (n8n automation) will be re-synced when PRs #99–#101 are merged. PRs #99–#101 are currently OPEN, so those rows are not marked as merged in this report.

## 6. Documentation
- Sprint 5 docs: docs/sprint5/S5-SM-02-release-gate-and-26-req-checklist.md, docs/sprint5/S5-SM-03-final-demo-script-and-deck.md (PR #87 merged).
- QA evidence: docs/sprint5/GPWP-191-198-smoke-debug-matrix.md (PR #92).
- This report: docs/sprint5/GPWP-192-final-project-report.md (published in Confluence: https://sistemas-uce.atlassian.net/wiki/spaces/GPWP/pages/27983876/Final+Project+Report+Sprint+5+GPWP-192).
- Existing refs: docs/sprint3/BA-12-qa-prod-smoke-test.md, docs/sprint4/environments-and-ports.md, OpenAPI/Postman.

## 7. Postman / OpenAPI
- Postman: packages/contracts/postman/espacio-phase2.postman_collection.json (+ LOCAL/QA/PROD environments). Updated/synced in Sprint 4 (#74) and GPWP-181 follow-up context (#90 noted).
- OpenAPI: packages/contracts/openapi/espacio-openapi-v2.yaml.

## 8. Figma / Visual Reference
- Visual reference (proposal only): https://espacioprograweb.ai.studio (HTTP 200 on quick check; full UI not captured).
- Current implementation palette (kept): @espacio/ui tokens (--espacio-primary #17324d, --espacio-accent #20a69a, --espacio-billing #e67e22, neutrals/danger/warning as defined in packages/ui/src/tokens.css).
- Decision for GPWP-193: **no palette migration** to ai.studio in this pass; only consistency fixes.

## 9. QA & PROD Evidence
- Static/local checks: PASS for public-qr typecheck/build, shell typecheck, mf-catalog typecheck (see PR #91 / SMK evidence doc).
- Live QA/PROD: **PENDING/BLOCKED** (AWS Academy Lab powered off; QA S3 404, QA ALB 503 on 2026-12-29 quick check).
- SMK-10..SMK-15: see docs/sprint5/GPWP-191-198-smoke-debug-matrix.md.
- PROD v2.0.0 / PR #51: PR #51 merged to main (2026-12-18). No live PROD validation performed in this run.

## 10. CI/CD Note (follow-up)
- Recommendation (from PR #90 review): move persistence integration tests from InMemory adapters to **Testcontainers** or real DB service containers in CI (MySQL/MongoDB/Redis) for scheduling/catalog flows. Keep InMemory for unit tests only. Track as DevOps follow-up (Rodrigo/Sebastián).

## 11. Pending manual actions (owner)
1. Turn on AWS Academy Lab and re-run SMK-10..15 live (QA/PROD) with screenshots (GPWP-191/GPWP-198 — PENDING, AWS lab off); confirm Keycloak QA/PROD URLs and test users (set passwords in Keycloak admin; do not store in repo).
2. Approve/merge PR #97 after CI/review.
3. Re-sync this report and matrix rows #8, #16 and #20 when PRs #99–#101 are merged.
