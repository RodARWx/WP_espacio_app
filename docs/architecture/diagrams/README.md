# Versioned Architecture Diagrams

- **Owner Role:** Architecture
- **Tech Stack:** Interactive HTML (Archify v3.5.0) + Vector SVG
- **Workspace Dependencies:** None
- **Related Jira Tickets:** `GPWP-36..42`, `GPWP-135`, `GPWP-183`

## Responsibility
Single clean set of canonical architecture diagrams mirrored in Confluence (`03. Software Architecture & Diagrams` and `04. Database Design & ADRs`), aligned with the Sprint 5 QA/PROD deployment topology on `develop`. Duplicate PNG exports and superseded Sprint 3/4 diagrams (`arch-09-c4-level2`, `arch-10-embeddings-rag`, `arch-14a`, `arch-14b`) were removed in `GPWP-183`.

## Canonical Diagram Catalog

| File | Scope | Notes |
| :--- | :--- | :--- |
| `gpwp-183-final-runtime-architecture.html` | **Final QA/PROD Runtime Architecture (Interactive)** | Generated and verified with **Archify v3.5.0** against `origin/develop` (`8da9a91`, 38/38 source citations verified, headless browser check PASS). |
| `gpwp-183-final-runtime-architecture.svg` | **Final QA/PROD Runtime Architecture (Vector SVG)** | Static light-theme SVG export for PRs, READMEs, and Confluence embedding. |
| `arch-07-monorepo-dependency-graph.svg` | Monorepo Workspace Dependency Graph | Turborepo + `pnpm` + Maven module dependency boundaries. |
| `arch-08-microfrontends-module-federation.svg` | Microfrontends & Module Federation Contract | Host (`apps/shell`) + federated remote topology and ingress path. |
| `arch-09-c4-level1-context-v2.svg` | C4 Level 1 — System Context | Actors and external system boundaries. |
| `arch-11-dual-architecture-principles.svg` | Dual Architecture Principles | Backend DDD + Hexagonal (Ports & Adapters) and Frontend MVVM + SOLID. |
| `arch-13-owasp-defense-in-depth.svg` | OWASP Top 10 Defense-in-Depth | Layered security controls across edge, IAM, backend, frontend, and CI/CD. |

## Verified QA/PROD Runtime Summary (`GPWP-183`)
- **Ingress:** Clients (Web, Desktop Electron NSIS `.exe`, Mobile Capacitor Android `.apk`) -> Cloudflare Edge (TLS Full Strict + WAF; repo wiring ready in `GPWP-184`, external DNS/origin-cert/WAF activation pending) -> AWS S3 (static frontends) and AWS ALB (`QA :8080` / `PROD :80`). Note: `apps/api-gateway` is implemented in Java 21 / Spring Cloud Gateway, while QA/PROD Compose currently routes AWS ALB directly to Nginx `backend-lb`.
- **EC2 Compute (10 base containers + 1 optional profile):** `shell` (`:80`), `public-qr` (`:8083`), `backend-lb` (Nginx `1.27.5-alpine` `:8080` round-robin + passive failover), `backend-1`, `backend-2` (Spring Boot 3 / Java 21), `keycloak` (`26.0`, `:8443`), `mysql`, `mongodb`, `redis`, `keycloak-db`, plus optional `n8n` (`profiles: ["n8n"]`, `127.0.0.1:5678`).
- **4 Active Databases:** `MySQL 8.4`, `MongoDB 7.0`, `Redis 7.2`, and `PostgreSQL 16` (`keycloak-db`). **`Qdrant` was retired** in `GPWP-172` and is guarded against reintroduction by `infra/ops/ha-config.test.mjs`.
- **Observability & Payments:** Sentry (backend + Shell `RemoteErrorBoundary`) and Site24x7 monitor catalog (`GPWP-185`, external credentials pending); Stripe Test Mode (`GPWP-182`, open PR `#102`).
