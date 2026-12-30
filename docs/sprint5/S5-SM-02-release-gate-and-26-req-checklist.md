# S5-SM-02 — Release Pipeline (`develop -> qa -> main`) & 26-Requirement Readiness Checklist (`GPWP-179`)

**Project:** ESPACIO (`RodARWx/WP_espacio_app`)  
**Jira:** `GPWP-179` (`[S5-SM-02]`)  
**Owner:** Rodrigo Sango (Scrum Master — Sprint 5)  
**Target Release Date:** 2026-12-24  
**Base Verified:** `origin/develop` (`dcc01ee`), `docs/sprint4/scope-consistency-matrix.md`, `docs/sprint4/environments-and-ports.md`

---

## 1. PR & Promotion Governance (`develop -> qa -> main`)

> **Updated Policy:** Double PR approval is **not** required. Standard peer review + green automated CI checks are enforced across `develop` and `qa`.

| Stage | Source → Target | Required Checks | Approval / Merge Rule |
| :--- | :--- | :--- | :--- |
| **Feature Integration** | `feature/*`, `fix/*`, `docs/*`, `ops/*` → `develop` | `ci-base-pipeline.yml` (Lint & Build, SOLID Checklist Gate, Unit, Functional, E2E, k6, Docker Build) + `owasp-qa-gate.yml` | Standard peer review + all CI checks green |
| **QA Promotion** | `develop` → `qa` | All CI checks green + `cd-qa-deploy.yml` reusable CI gate + S3 + EC2 (`QA_IMAGE_TAG=qa-<sha>`) + healthchecks | Team/SM coordination after QA smoke verification |
| **Production Release** | `qa` → `main` | All CI + OWASP + Smoke checks green + `cd-prod-deploy.yml` reusable CI gate + S3 + EC2 (`PROD_IMAGE_TAG=prod-<sha>`) + EC2/ALB healthchecks | **Exclusively approved & merged by `JuanGuevara90`** |

### Current Open PRs on `RodARWx/WP_espacio_app` (as of 2026-12-22)

| PR | Branch → Base | Author | CI Status | Action Needed |
| :--- | :--- | :--- | :--- | :--- |
| **#86** | `chore/update-real-alb-endpoints` → `develop` | `Santy4lv` | **5/5 PASS** | Ready for peer review & merge |
| **#85** | `feature/GPWP-177-ui-mfe-integration` → `develop` | `Santy4lv` | **4/5 PASS** (`SOLID Checklist Verification Gate` **FAILED**) | Author to complete SOLID checklist in PR description before merge |

---

## 2. 26-Requirement Readiness Matrix (QA & PROD)

| # | Requirement | Status on `develop` | Evidence / Current Implementation | Sprint 5 Owner & Ticket |
| :---: | :--- | :---: | :--- | :--- |
| 1 | **Mono Repo** | Ready | Turborepo + `pnpm` workspace (`apps/*`, `packages/*`, `infra/*`) | Done |
| 2 | **Backend (Spring Boot) & Frontend (ReactJS)** | Ready | `apps/backend` (Java 21 / Spring Boot 3) + `apps/shell` (React 19) | Done |
| 3 | **Multiplatform (Web, Mobile, Desktop, RBAC)** | In Progress | **Web** (`shell`/`public-qr`) has separate QA & PROD CD (`cd-qa-deploy.yml`, `cd-prod-deploy.yml`). **Desktop** (`apps/desktop`) & **Mobile** (`apps/mobile`) are currently configured **only for QA** (`ec.edu.uce.espacio.qa`), and Desktop uses `--win dir` (unpacked `.exe`) instead of an **installer** (`nsis`). Separate QA/PROD configs, Desktop installer, and Mobile PROD build (`GPWP-189`) are pending | `GPWP-189` (FE) |
| 4 | **Microfrontends** | In Progress | `apps/shell` + `apps/mf-catalog` (Module Federation); PR #85 open for unified MFE views (`GPWP-177`) | `GPWP-188` (FE) |
| 5 | **Security (Cloudflare / Keycloak / CORS)** | In Progress | Keycloak OIDC PKCE + JWT + CORS active; Cloudflare HTTPS routing to be finalized in QA/PROD | `GPWP-184` (OPS) |
| 6 | **AWS + PaaS (S3, EC2, ALB, etc.)** | In Progress | AWS S3 static frontends + EC2 Docker Compose + AWS ALB (`cd-qa-deploy.yml`, `cd-prod-deploy.yml`). **Recommendation:** isolate QA and PROD in separate AWS accounts | `GPWP-184`, `GPWP-185`, `GPWP-186` (OPS) |
| 7 | **Payment Gateway (Stripe)** | Pending | `POST /api/v1/webhooks/stripe` permitAll exists; Stripe checkout, webhook & refund flow in Sprint 5 | `GPWP-182` (BE) |
| 8 | **Testing in CI/CD (Unit, Functional, E2E, k6)** | Ready (CI) / Live PROD deploy pending | `ci-base-pipeline.yml` runs Unit, Functional (backend integration + HTTP smoke on `functional` profile), Playwright E2E and k6 smoke/load jobs on PR and merge to `develop`/`qa`/`main`; `cd-qa-deploy.yml` and `cd-prod-deploy.yml` reuse the CI gate, pin images by commit SHA, and verify EC2/ALB healthchecks. Live QA/PROD deployment still requires external secrets and release-owner merge approval (`GPWP-186`) | `GPWP-186` (OPS), `GPWP-190` (FE) |
| 9 | **Docker & DockerHub** | Ready | Dockerfiles + `docker-compose.{local,qa,prod}.yml` + DockerHub push in CD | Done |
| 10 | **Design Principles (≥4: SOLID, DRY, KISS, GRASP, etc.)** | Ready | Enforced via PR SOLID gate + `ADR-020` + domain/application separation | `GPWP-183` (ARCH) |
| 11 | **Databases (≥4: Relational, Cache, Document, etc.)** | In Progress | MySQL 8.4 (Flyway `V1`–`V4` + JPA), MongoDB 7.0 (Audit), Redis 7.2 (10-min lock). Qdrant removed in QA/PROD (`GPWP-172`); verify 4th DB or document final DB count | `GPWP-181` (BE) |
| 12 | **API Gateway** | In Progress | `apps/api-gateway` exists in repo; QA/PROD currently route ALB → `backend:8080` directly — align decision/deployment | `GPWP-184` (OPS) |
| 13 | **Load Balancer** | Ready | AWS ALB in QA (`:8080`) / PROD (`:80`) + Nginx LB profile in local Compose | `GPWP-185` (OPS) |
| 14 | **Communication Methods (≥3: REST, Webhooks, etc.)** | In Progress | REST API active; Stripe Webhooks (`GPWP-182`) & n8n Webhooks (`GPWP-187`) in Sprint 5 | `GPWP-182` (BE), `GPWP-187` (OPS) |
| 15 | **Architectures (≥2: Hexagonal, MVVM)** | Ready | Backend DDD + Hexagonal (`domain`, `application`, `infrastructure`); Frontend MVVM + Ports/Adapters | `GPWP-183` (ARCH) |
| 16 | **Monitoring & Alerting (Sentry, Site24x7)** | Pending | `infra/observability/sentry-wiring.mjs` exists; `SENTRY_DSN` & Site24x7 alerts to be activated in QA/PROD | `GPWP-185` (OPS) |
| 17 | **High Availability** | Pending | Single EC2 topology in Sprint 4; ALB/replicas HA configuration scheduled in Sprint 5 | `GPWP-185` (OPS) |
| 18 | **Documentation (Swagger, Conventional Commits, PRs, READMEs)** | Ready | OpenAPI v2, Postman collections, ADRs, runbooks, Conventional Commits | `GPWP-192` (BA) |
| 19 | **LLM or VLM** | Out of Scope (S4) | Documented as discarded/deferred in `scope-consistency-matrix.md`; confirm final defense stance | `GPWP-192` (BA) |
| 20 | **n8n** | Pending | `infra/n8n` container in local Compose; minimal webhook workflow for visit/payment notifications in Sprint 5 | `GPWP-187` (OPS) |
| 21 | **RAG** | Out of Scope (S4) | Diagrams only (`arch-10`); no runtime implementation on `develop` | `GPWP-192` (BA) |
| 22 | **Astro** | Ready | `apps/public-qr` (Astro 5) wired to `GET /api/v1/public/properties/qr/{code}` (`GPWP-146`, `GPWP-160`) | `GPWP-188` (FE) |
| 23 | **SDD & ODD** | Ready | OpenAPI-driven contracts (`packages/contracts`) + structured logging / correlation IDs | `GPWP-183` (ARCH) |
| 24 | **WebAssembly** | Out of Scope (S4) | `packages/wasm-spatial` is placeholder only (`scope-consistency-matrix.md`) | `GPWP-192` (BA) |
| 25 | **Embeddings Architecture** | Out of Scope (S4) | Documented in `arch-10` diagrams only; Qdrant retired in QA/PROD (`GPWP-172`) | `GPWP-192` (BA) |
| 26 | **OWASP** | Ready | `owasp-qa-gate.yml`, SSRF allowlist tests, security headers, Keycloak RBAC, protected Swagger in PROD | Done |

---

## 3. Infrastructure Recommendation: AWS Account Separation (QA vs. PROD)

- **Current State (Sprint 4):** QA (`:8080`) and PROD (`:80`) share the same AWS account and fallback ALB DNS (`espacio-alb-1496199032.us-east-1.elb.amazonaws.com`), as documented in `docs/sprint4/environments-and-ports.md`.
- **Target Recommendation:** Isolate **QA** and **PROD** into **separate AWS accounts** (each with its own IAM role/credentials, GitHub Environment secrets, S3 buckets, EC2 instances, and dedicated ALB) to prevent cross-environment blast radius, resource contention, and accidental production impact.

---

## 4. Promotion Checklist to Close `GPWP-179`

- [ ] Merge approved `develop` PRs (resolve #85 SOLID gate, review/merge #86).
- [ ] Verify Sprint 5 backend/frontend/ops tickets (`GPWP-181`..`GPWP-193`) on `develop`.
- [ ] Open and merge `develop -> qa` PR; verify QA smoke tests (`SMK-10`..`SMK-15`).
- [ ] Open `qa -> main` PR and notify **`JuanGuevara90`** for final approval, merge, and `v1.0.0` / final release tag.
- [ ] Sign off final 26-requirement matrix with BA (`GPWP-192`).
