# GPWP-192 - Final Project Report (Sprint 5 Draft)

**Project:** ESPACIO (RodARWx/WP_espacio_app)  
**Date (UTC):** 2026-12-30  
**Author:** igabrielrm (OpenCode agent)  
**Status:** Sprint 5 consolidated report (UTF-8), synced with `origin/develop` (`8da9a91`, PRs `#97`–`#101` merged). Live QA/PROD evidence pending (AWS Academy lab off).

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
| PR #97 (GPWP-192) merged | UTF-8 conversion and 26-req matrix completion | MERGED (2027-01-01) |
| PR #98 (GPWP-184) merged | Keycloak 26.0 production mode + Postgres 16 + Cloudflare HTTPS deploy config | MERGED (2027-01-01) |
| PR #99 (GPWP-185) merged | HA backend replicas (`backend-1`/`backend-2` + Nginx `backend-lb`), Sentry & Site24x7 | MERGED (2027-01-01) |
| PR #100 (GPWP-187) merged | Minimal n8n visit/payment notification workflow, fixtures & contract verifier | MERGED (2027-01-01) |
| PR #101 (GPWP-186) merged | CI/CD functional, E2E & SHA-verified `k6` load pipeline with PROD release gate | MERGED (2027-01-01) |
| PR #102 (GPWP-182) | Stripe Test Mode checkout, HMAC webhook & 100% refund flow | OPEN (Hexagonal/SOLID audited in `GPWP-183`, pending merge) |
| PR #85 (GPWP-177) | Unified MFE views/design system | CLOSED / NOT MERGED (superseded by #88) |

### 4.1 Astro public-qr finding (real)
- apps/public-qr uses **Astro 5** with output: "static" (apps/public-qr/astro.config.mjs).
- Routes: / directory and /p/index.astro detail page (query-param based ?code=); index script redirects /p/<code> to /p/?code=<code> for S3 error-document fallback.
- Data flow: client-side fetch to GET /api/v1/public/properties (directory) and .../api/v1/public/properties/{code} (detail) via HttpQrListingRepository.
- QR dynamic support: works for newly created properties **without rebuild** (runtime fetch), provided QR points to deployed public-qr host /p/<code> or /p/?code=<code> and backend has the property.
- Visit CTA: links to ${PUBLIC_SHELL_URL}/visits?propertyCode=... (depends on PUBLIC_SHELL_URL being set at build/deploy).
- Build evidence: corepack pnpm --filter @espacio/public-qr build PASS (static, 2 pages, client JS chunk ~7.26 kB gzip 2.96 kB). Not zero-JS (small hydration script), but lightweight.

### 4.2 Keycloak finding (real)
- Keycloak/OIDC **exists in code/config**: apps/shell/src/auth/keycloakOidc.ts (PKCE), AuthSessionBar, useShellStore, envs in apps/shell/.env.example, separate `espacio-qa` and `espacio` realms, and production-mode Keycloak + PostgreSQL 16 Compose services (`GPWP-184`, PR `#98`).
- Live QA/PROD Keycloak/HTTPS **not yet validated against running AWS EC2/Cloudflare** (AWS Academy lab powered off; external DNS/origin-TLS activation pending).

## 5. Requirements (26 Mandatory + 1 Optional) - Traceability Matrix

**Official source:** Confluence `02. Business Requirements & Discovery (BA)` (GPWP space), Section 4 "Proposal Feedback & Practical Requirements Gap Matrix" + Section 5 "QA & PROD Environment Acceptance Checklist" (26 Mandatory + 1 Optional). Cross-checked with `docs/sprint5/S5-SM-02-release-gate-and-26-req-checklist.md` and `docs/architecture/gpwp-183-architecture-alignment-and-pr-review.md` (`origin/develop` `8da9a91`).

Legend: **PASS/DONE** = demonstrated in code/CI/docs now. **PARTIAL** = implemented in repo/CI but missing live QA/PROD runtime proof (AWS lab off or external credentials pending). **NOT EVIDENCED** = out of scope / no runtime implementation.

| # | Type | Practical Requirement (official) | Evidence (real) | Status | Notes / Gap |
|---|---|---|---|---|---|
| 1 | M | Unified Mono Repo across QA & PROD | Single repo with `apps/`, `packages/`, `infra/`, `docs/`; pnpm/turbo + Maven root reactor; CI workflows. | PASS/DONE | Structure evidenced; live PROD runtime check pending AWS lab activation. |
| 2 | M | 1 Backend (Java Spring Boot) + 1 Frontend (ReactJS Web) | `apps/backend` (Spring Boot 3/Java 21) + `apps/shell` React 19/Vite. | PASS/DONE | Core stack present. |
| 3 | M | Web, Mobile, Desktop + Roles & Permissions (RBAC) | Web shell; mobile/desktop wrappers configured for QA & PROD (PR `#89`). RBAC in backend/gateway security config. | PARTIAL | Code/wrappers ready; full live RBAC E2E pending AWS lab activation. |
| 4 | M | Microfrontends architecture in QA & PROD | `apps/shell` + `apps/mf-catalog` remote with fallback (`#88`/`#91`). | PARTIAL | MF architecture implemented; live QA/PROD check pending AWS lab activation. |
| 5 | M | Cloudflare + Keycloak + strict CORS policy | Keycloak 26.0 production mode + Postgres 16 + QA/PROD realms (`#98`); CORS config; Cloudflare deploy vars wired. | PARTIAL | Repo wiring done; external Cloudflare DNS/TLS/WAF and live validation pending. |
| 6 | M | AWS + PaaS (Strapi/Contentful/Supabase) | AWS S3/EC2/ALB workflows & Compose stacks exist (`#98`–`#101`). | PARTIAL | AWS infra ready in repo; no PaaS CMS integration; live AWS validation pending. |
| 7 | M | Stripe / PayPal payment gateway | Stripe Test Mode checkout, HMAC-SHA256 webhook, Flyway `V5`, and 100% refund flow implemented in open PR `#102` (`GPWP-182`). | PARTIAL (PR Open) | Audited in `GPWP-183`; pending merge into `develop` and live test run. |
| 8 | M | Unit, Functional, E2E & Load Testing (FE & BE) in GitHub Actions | `ci-base-pipeline.yml` runs Lint/Build, SOLID gate, Unit, Functional (`functional` profile + HTTP smoke), Playwright E2E (`#94`/`#95`), and SHA-verified `k6 v2.4.0` smoke/load (`#101`). | PASS/DONE (CI) | All 4 automated test layers wired in CI; live PROD promotion pending release owner (`JuanGuevara90`). |
| 9 | M | Docker + DockerHub registry (QA & PROD) | Multi-stage Dockerfiles, Compose stacks, SHA-pinned DockerHub push & per-service tag verification (`#101`). | PARTIAL | Repo/CI verified; live QA/PROD deployment pending AWS lab activation. |
| 10 | M | Design Principles (>=4: SOLID, DRY, KISS, GRASP) & Architectures mapping | SOLID checklist/gate in PRs/CI; `ADR-020`; Hexagonal/MVVM structure audited in `GPWP-183`. | PASS/DONE | Evidenced in code, ADRs, and PR review log. |
| 11 | M | DBs >=4 incl. 1 Cache + 1 Document | **4 active DBs in QA/PROD Compose:** MySQL 8.4, MongoDB 7.0 (audit), Redis 7.2 (10-min lock), and **PostgreSQL 16 (`keycloak-db`, `#98`)**. Qdrant retired in `GPWP-172`. | PASS/DONE (Repo) | All 4 DBs wired in QA/PROD Compose; live AWS validation pending. |
| 12 | M | API Gateway in QA & PROD | `apps/api-gateway` (Spring Cloud Gateway, Java 21) implemented with CORS/JWT/tests; QA/PROD Compose currently routes AWS ALB directly to Nginx `backend-lb`. | PARTIAL | Gateway implemented in code; inline Compose routing deferred in favor of direct ALB -> Nginx LB. |
| 13 | M | Load Balancer in QA & PROD | AWS ALB + Nginx HA `backend-lb` (`nginx:1.27.5-alpine`, round-robin + passive failover, `#99`). | PARTIAL | Repo/local HA tests passing (7/7); live AWS failover pending AWS lab activation. |
| 14 | M | >=3 communication methods incl. REST (REST/Webhooks/WebSockets/GraphQL/gRPC) | REST API active; n8n webhooks (`#100`) merged; Stripe signed webhooks (`#102`) open. | PARTIAL | REST + n8n + Stripe webhooks evidenced in repo; live E2E pending merge/AWS. |
| 15 | M | >=2 Architectures (Hexagonal + MVVM/MVC) | Hexagonal backend (`domain`, `application`, `scheduling-lock`, `infrastructure`) + frontend MVVM + Ports/Adapters (`ADR-020`). | PASS/DONE | Verified in code and `GPWP-183`. |
| 16 | M | Monitoring & Alerting (Sentry.io + Site24x7) | Backend & Shell Sentry wired (`send-default-pii: false`, QA `1.0`, PROD `0.2`) + Site24x7 monitor catalog (`#99`). | PARTIAL | Repo/contract tests pass; live DSNs & Site24x7 account activation pending. |
| 17 | M | High Availability (HA) multi-replica/failover | Dual replicas (`backend-1`, `backend-2`) behind Nginx `backend-lb` + `verify-ha-replicas.sh` (`#99`). | PARTIAL | Container-level HA verified in repo; Multi-AZ second EC2/ASG is external AWS step. |
| 18 | M | Documentation & Git (Swagger, Conventional Commits, PRs, README) | OpenAPI v2, Postman collections, aligned ADRs (`001–020`), Archify diagram (`GPWP-183`), runbooks, Conventional Commits. | PASS/DONE | Single clean English documentation set maintained on `develop`. |
| 19 | M | Use LLM or VLM | No runtime LLM/VLM feature in Sprint 5 scope. | NOT EVIDENCED | Out of scope. |
| 20 | M | n8n Automation | Optional `profiles: ["n8n"]` service, 8-node workflow JSON, event schema, fixtures & verifier merged (`#100`). | PARTIAL | Offline verifier/tests pass; live instance activation & SMTP binding pending. |
| 21 | M | RAG | No runtime RAG pipeline in Sprint 5 scope. | NOT EVIDENCED | Out of scope. |
| 22 | M | Astro public site in QA & PROD | `apps/public-qr` Astro 5 static app implemented, built, and included in CD workflows (`#88`). | PARTIAL | Build proven; live QA/PROD URL verification pending AWS lab activation. |
| 23 | M | SDD & ODD | OpenAPI + n8n JSON Schema contracts (`packages/contracts`), PR gates, structured logs, `X-Correlation-ID`, Sentry & Site24x7 wiring. | PASS/DONE (Repo) | Live ODD dashboard telemetry pending external DSN/account activation. |
| 24 | M | WebAssembly (.wasm) module in QA & PROD | `packages/wasm-spatial` is a reserved placeholder workspace. | NOT EVIDENCED | Out of scope for Sprint 5 runtime. |
| 25 | M | Embeddings Architecture | Qdrant retired in `GPWP-172` and blocked by `ha-config.test.mjs`. | NOT EVIDENCED | Out of scope. |
| 26 | M | Implement OWASP Top 10 controls | `owasp-qa-gate.yml`, SSRF allowlist tests, security headers, Keycloak RBAC, protected Swagger in PROD. | PASS/DONE (Repo) | Baseline controls & automated scans pass in CI. |
| Opt 1 | O | SSR, SSG, ISR & CSR (Next.js) | Astro static output exists for `public-qr`; `apps/web-ssr` is a reserved placeholder. | PARTIAL (static only) | Only static Astro output evidenced. |

## 6. Documentation
- Architecture & ADRs: `docs/architecture/adr/README.md` (`ADR-001`–`ADR-020`), `docs/architecture/diagrams/gpwp-183-final-runtime-architecture.{html,svg}`, `docs/architecture/gpwp-183-architecture-alignment-and-pr-review.md`.
- Runbooks: `docs/runbooks/how-to-run-environments.md`, `docs/runbooks/ci-cd-testing-pipeline.md`, `docs/runbooks/live-release-qa-to-main.md`.
- Sprint 5 closure docs: `docs/sprint5/S5-SM-02-release-gate-and-26-req-checklist.md`, `docs/sprint5/S5-SM-03-final-demo-script-and-deck.md`, `docs/sprint5/GPWP-191-198-smoke-debug-matrix.md`, `docs/sprint5/GPWP-197-fe-manual-debug.md`, and this report (Confluence: https://sistemas-uce.atlassian.net/wiki/spaces/GPWP/pages/27983876/Final+Project+Report+Sprint+5+GPWP-192).

## 7. Postman / OpenAPI
- Postman: `packages/contracts/postman/espacio-phase2.postman_collection.json` (+ LOCAL/QA/PROD environments).
- OpenAPI: `packages/contracts/openapi/espacio-openapi-v2.yaml`.

## 8. Figma / Visual Reference
- Visual reference (proposal only): https://espacioprograweb.ai.studio (HTTP 200 on quick check; full UI not captured).
- Current implementation palette (kept): `@espacio/ui` tokens (`--espacio-primary #17324d`, `--espacio-accent #20a69a`, `--espacio-billing #e67e22`, neutrals/danger/warning as defined in `packages/ui/src/tokens.css`).
- Decision for GPWP-193: **no palette migration** to ai.studio in this pass; only consistency fixes.

## 9. QA & PROD Evidence
- Static/local checks: PASS for `public-qr` typecheck/build, `shell` typecheck, `mf-catalog` typecheck, and all 46 infra verification tests (`monorepo-audit`, `ha-config`, `ci-cd-pipeline-verify`, `verify-n8n-workflows`, `owasp-baseline-check`).
- Live QA/PROD: **PENDING/BLOCKED** (AWS Academy Lab powered off).
- SMK-10..SMK-15: see `docs/sprint5/GPWP-191-198-smoke-debug-matrix.md`.
- PROD baseline / PR `#51`: merged to `main` (2026-12-18). Final Sprint 5 promotion awaits `develop -> qa -> main` release gate.

## 10. CI/CD Note (follow-up)
- Recommendation (from PR `#90` review): move persistence integration tests from InMemory adapters to **Testcontainers** or real DB service containers in CI (MySQL/MongoDB/Redis) for scheduling/catalog flows. Keep InMemory for unit tests only.

## 11. Pending manual actions (owner)
1. Review and merge open PR `#102` (`GPWP-182` Stripe Test Mode) and `GPWP-183` architecture alignment PR into `develop`.
2. Turn on AWS Academy Lab, provision external Cloudflare/Sentry/Site24x7/n8n secrets, and re-run `SMK-10..15` live (QA/PROD) with screenshots (`GPWP-191`/`GPWP-198`).
3. Coordinate final `qa -> main` release approval with **`JuanGuevara90`**.
