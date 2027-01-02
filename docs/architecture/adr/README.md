# ESPACIO Architecture Decision Records (ADRs 001–020)

Canonical documentation is maintained in Confluence:  
[04. Database Design & Architecture Decision Records (ADRs)](https://sistemas-uce.atlassian.net/wiki/spaces/GPWP/pages/9076737)

> **Sprint 5 Live Alignment (`GPWP-183`, verified at `origin/develop` `8da9a91`):**
> - **ADR-002 / ADR-011 / ADR-015:** Live QA/PROD Compose stacks run **4 active databases**: `MySQL 8.4`, `MongoDB 7.0`, `Redis 7.2`, and **`PostgreSQL 16` (`keycloak-db`)**. **`Qdrant`** was retired in `GPWP-172` and is guarded against reintroduction by `infra/ops/ha-config.test.mjs`.
> - **ADR-017:** Container-level HA (`backend-1` + `backend-2` behind Nginx `backend-lb` on `:8080`), Sentry wiring, Site24x7 monitor catalog, and k6 CI checks are implemented in the repository (`GPWP-185`, `GPWP-186`). Cloudflare DNS/TLS Full (Strict)/WAF, Multi-AZ second EC2, live Sentry/Site24x7 accounts, and `n8n` SMTP activation remain external infra steps.
> - **ADR-018:** Root `pom.xml` is implemented and aggregates `apps/backend` (`domain`, `application`, `scheduling-lock`, `infrastructure`) and `apps/api-gateway` (implemented in Java 21 / Spring Cloud Gateway, though QA/PROD Compose currently routes AWS ALB directly to Nginx `backend-lb`).

| ID | Decision | Status | Jira |
| :--- | :--- | :--- | :--- |
| ADR-001 | Hexagonal Architecture (Ports & Adapters) + DDD | Accepted | GPWP-11 |
| ADR-002 | Polyglot Persistence (MySQL 8.4 + MongoDB + Redis; + PostgreSQL 16 for Keycloak in S5) | Accepted (Updated S5) | GPWP-11, GPWP-184 |
| ADR-003 | Externalized IAM with Keycloak (OAuth2 / OIDC + PKCE) | Accepted | GPWP-11 |
| ADR-004 | Unified React + TypeScript Client with Capacitor & Electron | Accepted | GPWP-11 |
| ADR-005 | Static Jamstack Landing Page with Astro | Accepted | GPWP-11 |
| ADR-006 | Stripe PaymentIntents, Signed Webhooks & Refunds API (`PR #102` open) | Accepted (PR Open) | GPWP-11, GPWP-182 |
| ADR-007 | Deterministic Invariants (`INV-01`–`INV-05`) & Role-Scoped Governance | Accepted | GPWP-11 |
| ADR-008 | Next.js SSR Evaluation (Superseded/Extended by ADR-016) | Extended | GPWP-11 |
| ADR-009 | Headless CMS Integration (Strapi / Contentful) with Astro Landing | Accepted | GPWP-11 |
| ADR-010 | Multi-Protocol Communication (REST, Webhooks, WebSockets, GraphQL & Runtime MCP) | Accepted | GPWP-11 |
| ADR-011 | Vector DB (`Qdrant` / `pgvector`) & AWS Cloud Deployment (`Qdrant` retired S4/S5) | Partially Retired | GPWP-11, GPWP-172 |
| ADR-012 | Unified Mono Repo (`pnpm` + Turborepo + Maven Workspaces) | Accepted | GPWP-41 |
| ADR-013 | Microfrontends Architecture (Shell Host + Vite Module Federation Remotes) | Accepted | GPWP-41 |
| ADR-014 | Client-Side WebAssembly (`.wasm`) Module via Rust + `wasm-pack` | Accepted (Placeholder) | GPWP-41 |
| ADR-015 | 4th Polyglot Database (Qdrant / `pgvector` HNSW Schema — replaced in runtime by `keycloak-db` Postgres 16) | Superseded in Runtime | GPWP-41, GPWP-172, GPWP-184 |
| ADR-016 | Next.js Optional Hybrid Rendering Strategy (SSG, ISR, SSR, CSR) | Accepted (Optional) | GPWP-41 |
| ADR-017 | Edge Security, API Gateway, Load Balancing, High Availability & ODD Telemetry (QA & PROD) | Accepted (Repo Ready) | GPWP-41, GPWP-184..186 |
| ADR-018 | Monorepo Workspace Boundaries (Turborepo + pnpm + Maven) | Accepted | GPWP-80, GPWP-183 |
| ADR-019 | React 19 + Vite Module Federation Host/Remote Contract | Accepted | GPWP-70 |
| ADR-020 | Frontend MVVM + SOLID Architecture Mapping & UI Token Consumption | Accepted | GPWP-73 |
