# Versioned Architecture Diagrams

- **Owner Role:** Architecture
- **Tech Stack:** Interactive HTML (Archify v3.5.0) + Vector SVG + Legacy PNG
- **Workspace Dependencies:** None
- **Related Jira Tickets:** `GPWP-36..42`, `GPWP-134`, `GPWP-135`, `GPWP-183`

## Responsibility
Canonical architecture diagrams mirrored in Confluence (`03. Software Architecture & Diagrams` and `04. Database Design & ADRs`), aligned with the actual QA/PROD deployment topology on `develop`.

## GPWP-183 (Final Runtime Architecture — Sprint 5 Aligned)
Generated and verified with **Archify v3.5.0** against `origin/develop` (`8da9a91598f7d136c73757874e47bcdfc86dc432`, repository source citations verified, headless browser check PASS):

- `gpwp-183-final-runtime-architecture.html`: Standalone interactive architecture diagram with component details, verified source citations, and reconciliation cards (supersedes the Sprint 4 `arch-14a`/`arch-14b` runtime snapshots).
- `gpwp-183-final-runtime-architecture.svg`: Static light-theme vector export for PRs, READMEs, and Confluence embedding.

**Verified QA/PROD Runtime Topology:**
- **Ingress:** Clients (Web, Desktop Electron NSIS `.exe`, Mobile Capacitor Android `.apk`) -> Cloudflare Edge (TLS Full Strict + WAF; repo wiring ready in `GPWP-184`, external DNS/origin-cert/WAF activation pending) -> AWS S3 (static frontends) and AWS ALB (`QA :8080` / `PROD :80`). Note: `apps/api-gateway` is implemented in Java 21 / Spring Cloud Gateway, but QA/PROD Compose currently routes AWS ALB directly to Nginx `backend-lb`.
- **EC2 Compute (10 base containers + 1 optional profile):** `shell` (`:80`), `public-qr` (`:8083`), `backend-lb` (Nginx `1.27.5-alpine` `:8080` round-robin + passive failover), `backend-1`, `backend-2` (Spring Boot 3 / Java 21), `keycloak` (`26.0`, `:8443`), `mysql`, `mongodb`, `redis`, `keycloak-db`, plus optional `n8n` (`profiles: ["n8n"]`, `127.0.0.1:5678`).
- **4 Active Databases:** `MySQL 8.4`, `MongoDB 7.0`, `Redis 7.2`, and `PostgreSQL 16` (`keycloak-db`). **`Qdrant` was retired** in `GPWP-172` and is guarded against reintroduction by `infra/ops/ha-config.test.mjs`.
- **Observability & Payments:** Sentry (backend + Shell `RemoteErrorBoundary`) and Site24x7 monitor catalog (`GPWP-185`, external credentials pending); Stripe Test Mode (`GPWP-182`, open PR `#102`).

## Legacy / Historical Diagrams (`GPWP-36..42`, `GPWP-134`)
- `arch-07` through `arch-13` (`.svg` / `.png`): Early architectural reference views (Monorepo, Microfrontends, C4 L1/L2 v2, RAG pipeline, Dual Architecture, OWASP Defense-in-Depth). Note: references to `Qdrant`, `Strapi`, `Dual PR Gate`, and inline `API Gateway` reflect earlier target designs superseded by `GPWP-183`.
- `arch-14a-high-level-platforms-deployment.png` & `arch-14b-high-level-software-layers.png`: Historical Sprint 4 snapshots (`7 Docker containers` per EC2, `Qdrant` as 4th DB). Use `gpwp-183-final-runtime-architecture.{html,svg}` as the single source of truth for Sprint 5 QA/PROD.
