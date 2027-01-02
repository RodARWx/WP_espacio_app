# S5-SM-02 — Release Pipeline (`develop -> qa -> main`) & 26-Requirement Readiness Checklist (`GPWP-179`)

- **Project:** ESPACIO (`RodARWx/WP_espacio_app`)
- **Jira:** `GPWP-179` (`[S5-SM-02]`), synced in `GPWP-183`
- **Owner:** Rodrigo Sango (Scrum Master — Sprint 5)
- **Target Release Date:** 2026-12-28
- **Base Verified:** `origin/develop` (`8da9a91`), `docs/runbooks/how-to-run-environments.md`, `docs/architecture/gpwp-183-architecture-alignment-and-pr-review.md`

---

## 1. PR & Promotion Governance (`develop -> qa -> main`)

> **Updated Policy:** Double PR approval is **not** required. Standard single-approval peer review + green automated CI checks are enforced across `develop` and `qa`.

| Stage | Source → Target | Required Checks | Approval / Merge Rule |
| :--- | :--- | :--- | :--- |
| **Feature Integration** | `feature/*`, `fix/*`, `docs/*`, `ops/*` → `develop` | `ci-base-pipeline.yml` (Lint & Build, SOLID Checklist Gate, Unit, Functional, E2E, k6, Docker Build) + `owasp-qa-gate.yml` | Standard single-approval peer review + all CI checks green |
| **QA Promotion** | `develop` → `qa` | All CI checks green + `cd-qa-deploy.yml` reusable CI gate + S3 + EC2 (`QA_IMAGE_TAG=qa-<sha>`) + healthchecks | Team/SM coordination after QA smoke verification |
| **Production Release** | `qa` → `main` | All CI + OWASP + Smoke checks green + `cd-prod-deploy.yml` reusable CI gate + S3 + EC2 (`PROD_IMAGE_TAG=prod-<sha>`) + EC2/ALB healthchecks | **Exclusively approved & merged by `JuanGuevara90`** |

### Sprint 5 Pull Requests Status on `RodARWx/WP_espacio_app` (Synced at `8da9a91`)

| PR | Branch → Base | Author | Status | Summary |
| :--- | :--- | :--- | :---: | :--- |
| **#86–#101** | `develop` integration | Team | **MERGED** | ALB endpoints, SM checklists, clean frontend & public-qr, Desktop NSIS / Mobile APK wrappers, `created_at` fix, UX polish, Playwright E2E, Keycloak + Postgres 16 + Cloudflare config (`GPWP-184`), HA replicas + Sentry + Site24x7 (`GPWP-185`), n8n notifications (`GPWP-187`), CI/CD functional + k6 gate (`GPWP-186`). |
| **#85** | `feature/GPWP-177-ui-mfe-integration` → `develop` | `Santy4lv` | **CLOSED** | Superseded by PR `#88`. |
| **#102** | `feat/GPWP-182-stripe-test-mode` → `develop` | `Santy4lv` | **OPEN** | Stripe Test Mode checkout, HMAC webhook & 100% refund flow (`GPWP-182`); pending peer review & merge. |

---

## 2. 26-Requirement Readiness Matrix (QA & PROD)

| # | Requirement | Status on `develop` | Evidence / Current Implementation | Sprint 5 Owner & Ticket |
| :---: | :--- | :---: | :--- | :--- |
| 1 | **Mono Repo** | Ready | Turborepo + `pnpm` workspace + Maven root reactor (`apps/*`, `packages/*`, `infra/*`) | Done |
| 2 | **Backend (Spring Boot) & Frontend (ReactJS)** | Ready | `apps/backend` (Java 21 / Spring Boot 3) + `apps/shell` (React 19) | Done |
| 3 | **Multiplatform (Web, Mobile, Desktop, RBAC)** | Ready (Repo) | Web (`shell`/`public-qr`), Desktop Electron NSIS installer (`apps/desktop`), Mobile Capacitor Android APK (`apps/mobile`) configured for QA & PROD (`GPWP-189`, PR `#89`). Live RBAC smoke pending AWS lab activation. | `GPWP-189` (FE) |
| 4 | **Microfrontends** | Ready (Repo) | `apps/shell` + `apps/mf-catalog` (Vite Module Federation) delivered in PR `#88` (`GPWP-188`) and polished in PR `#91`. | `GPWP-188` (FE) |
| 5 | **Security (Cloudflare / Keycloak / CORS)** | Ready (Repo) / Ext. Pending | Keycloak 26.0 production mode + Postgres 16 + separate QA/PROD realms (`espacio-qa`/`espacio`) wired in PR `#98` (`GPWP-184`). Cloudflare DNS/TLS Full (Strict)/WAF require external activation. | `GPWP-184` (OPS) |
| 6 | **AWS + PaaS (S3, EC2, ALB, etc.)** | Ready (Repo) / Ext. Pending | AWS S3 static frontends + EC2 Docker Compose + AWS ALB (`cd-qa-deploy.yml`, `cd-prod-deploy.yml`). **Recommendation:** isolate QA and PROD in separate AWS accounts. | `GPWP-184`, `GPWP-185`, `GPWP-186` (OPS) |
| 7 | **Payment Gateway (Stripe)** | PR `#102` Open | Stripe Test Mode checkout, HMAC-SHA256 webhook (`/api/v1/webhooks/stripe`), Flyway `V5`, and 100% refund flow implemented in open PR `#102` (`GPWP-182`). | `GPWP-182` (BE) |
| 8 | **Testing in CI/CD (Unit, Functional, E2E, k6)** | Ready (CI) / Live PROD Pending | `ci-base-pipeline.yml` runs Unit, Functional (`functional` profile + HTTP smoke), Playwright E2E, and SHA-256 verified `k6 v2.4.0` smoke/load gates (`GPWP-186`, PR `#101`). CD reuses CI gate and verifies exact SHA image tags. | `GPWP-186` (OPS), `GPWP-190` (FE) |
| 9 | **Docker & DockerHub** | Ready | Multi-stage Dockerfiles + `docker-compose.{local,qa,prod}.yml` + SHA-pinned DockerHub push in CD | Done |
| 10 | **Design Principles (≥4: SOLID, DRY, KISS, GRASP, etc.)** | Ready | Enforced via PR SOLID gate + `ADR-020` + Hexagonal domain/application separation + `GPWP-183` review | `GPWP-183` (ARCH) |
| 11 | **Databases (≥4: Relational, Cache, Document, etc.)** | Ready | **4 active DBs in QA/PROD Compose:** MySQL 8.4 (`V1`–`V4`, `V5` in PR `#102`), MongoDB 7.0 (Audit), Redis 7.2 (10-min lock), and **PostgreSQL 16 (`keycloak-db`)**. Qdrant retired in `GPWP-172` (regression guarded). | `GPWP-181` (BE), `GPWP-184` (OPS) |
| 12 | **API Gateway** | Implemented (Not Inline in Compose) | `apps/api-gateway` (Spring Cloud Gateway, Java 21) implemented with CORS/JWT/tests; QA/PROD Compose currently routes AWS ALB → Nginx `backend-lb:8080` → `backend-1`/`backend-2`. | `GPWP-183` (ARCH), `GPWP-184` (OPS) |
| 13 | **Load Balancer** | Ready | AWS ALB (`QA :8080` / `PROD :80`) + Nginx HA `backend-lb` (`nginx:1.27.5-alpine`, round-robin + passive failover, `GPWP-185`). | `GPWP-185` (OPS) |
| 14 | **Communication Methods (≥3: REST, Webhooks, etc.)** | Ready (Repo) | REST API active; n8n webhooks (`GPWP-187`, PR `#100`) merged; Stripe signed webhooks (`GPWP-182`, PR `#102`) open. | `GPWP-182` (BE), `GPWP-187` (OPS) |
| 15 | **Architectures (≥2: Hexagonal, MVVM)** | Ready | Backend DDD + Hexagonal (`domain`, `application`, `scheduling-lock`, `infrastructure`); Frontend MVVM + Ports/Adapters (`ADR-020`). | `GPWP-183` (ARCH) |
| 16 | **Monitoring & Alerting (Sentry, Site24x7)** | Ready (Repo) / Ext. Pending | Backend & Shell Sentry wired (`send-default-pii: false`, QA `1.0`, PROD `0.2`) + Site24x7 monitor catalog (`GPWP-185`, PR `#99`). External DSN/account credentials pending. | `GPWP-185` (OPS) |
| 17 | **High Availability** | Ready (Container HA) / Multi-AZ Ext. | Dual Spring Boot replicas (`backend-1`, `backend-2`) behind Nginx `backend-lb` with CD replica verification (`GPWP-185`, PR `#99`). Second-AZ EC2/ASG remains external AWS step. | `GPWP-185` (OPS) |
| 18 | **Documentation (Swagger, Conventional Commits, PRs, READMEs)** | Ready | OpenAPI v2, Postman collections, aligned ADRs (`001–020`), Archify diagram (`GPWP-183`), runbooks, Conventional Commits. | `GPWP-183` (ARCH), `GPWP-192` (BA) |
| 19 | **LLM or VLM** | Out of Scope | Deferred/out of scope for Sprint 5 runtime. | `GPWP-192` (BA) |
| 20 | **n8n** | Ready (Repo) / Ext. Pending | Optional `profiles: ["n8n"]` service, 8-node workflow JSON, event schema, and contract tests merged in PR `#100` (`GPWP-187`). Live SMTP binding pending. | `GPWP-187` (OPS) |
| 21 | **RAG** | Out of Scope | Deferred/out of scope; no runtime implementation on `develop`. | `GPWP-192` (BA) |
| 22 | **Astro** | Ready | `apps/public-qr` (Astro 5 static build) wired to `GET /api/v1/public/properties/{code}` (`GPWP-188`). | `GPWP-188` (FE) |
| 23 | **SDD & ODD** | Ready | OpenAPI/JSON Schema contracts (`packages/contracts`) + structured logs, `X-Correlation-ID`, Sentry & Site24x7 wiring. | `GPWP-183` (ARCH) |
| 24 | **WebAssembly** | Out of Scope | `packages/wasm-spatial` is a reserved placeholder workspace. | `GPWP-192` (BA) |
| 25 | **Embeddings Architecture** | Out of Scope | Deferred/out of scope; Qdrant retired from QA/PROD in `GPWP-172`. | `GPWP-192` (BA) |
| 26 | **OWASP** | Ready | `owasp-qa-gate.yml`, SSRF allowlist tests, security headers, Keycloak RBAC, protected Swagger in PROD. | Done |

---

## 3. Infrastructure Recommendation: AWS Account Separation (QA vs. PROD)

- **Current State:** QA (`:8080`) and PROD (`:80`) share the same AWS Academy account; see [`docs/runbooks/how-to-run-environments.md`](../runbooks/how-to-run-environments.md) for active endpoints and ports.
- **Target Recommendation:** Isolate **QA** and **PROD** into **separate AWS accounts** (each with its own IAM role/credentials, GitHub Environment secrets, S3 buckets, EC2 instances, and dedicated ALB) to prevent cross-environment blast radius, resource contention, and accidental production impact.

---

## 4. Promotion Checklist to Close `GPWP-179`

- [x] Merge Sprint 5 infrastructure, CI/CD, frontend, and ops PRs (`#86`–`#101`) into `develop`.
- [ ] Review and merge open PR `#102` (`GPWP-182` Stripe Test Mode) and `GPWP-183` architecture docs PR into `develop`.
- [ ] Open and merge `develop -> qa` PR; verify live QA smoke tests (`SMK-10`..`SMK-15`) once AWS Academy lab is powered on.
- [ ] Open `qa -> main` PR and notify **`JuanGuevara90`** for final approval, merge, and production release tag.
- [ ] Sign off final 26-requirement matrix with BA (`GPWP-192`).
