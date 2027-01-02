# GPWP-183 — Final Architecture Alignment & Sprint 5 SOLID/Hexagonal PR Review

- **Ticket:** [GPWP-183](https://sistemas-uce.atlassian.net/browse/GPWP-183) (`[S5-ARCH-01]`)
- **Base Verified:** `origin/develop` (`8da9a91598f7d136c73757874e47bcdfc86dc432`)
- **Diagrams:** [gpwp-183-final-runtime-architecture.html](./diagrams/gpwp-183-final-runtime-architecture.html) · [gpwp-183-final-runtime-architecture.svg](./diagrams/gpwp-183-final-runtime-architecture.svg)
- **Review Policy:** Single-approval policy (no Dual PR Gate). Author of PR `#102` (`Santy4lv`) does **not** self-approve.

---

## 1. Architecture Documentation vs. Live QA/PROD Topology Reconciliation

| Area | Previous Docs / ADRs / Diagrams | Actual State on `origin/develop` (`8da9a91`) | Status / Action Taken |
| :--- | :--- | :--- | :--- |
| **ADR Index** | Title `ADRs 001–018` in `docs/architecture/adr/README.md` | Table spans `ADR-001` through `ADR-020` | Updated title & S5 runtime status notes |
| **Root Maven Reactor** | `ADR-018` stated `planned root pom.xml in GPWP-86` | Root `pom.xml` exists and aggregates `apps/backend` (`domain`, `application`, `scheduling-lock`, `infrastructure`) and `apps/api-gateway` | Updated `ADR-018` |
| **EC2 Container Count** | `arch-14a` noted `7 Docker containers` per EC2 | **10 base containers + 1 optional profile**: `mysql`, `mongodb`, `redis`, `keycloak-db`, `keycloak`, `backend-1`, `backend-2`, `backend-lb` (Nginx), `shell`, `public-qr`, plus optional `n8n` (`profiles: ["n8n"]`) | Updated `diagrams/README.md` + generated Archify runtime diagram |
| **Polyglot Databases (4)** | `arch-14b` / `ADR-015` listed `MySQL, Redis, MongoDB, Qdrant` | **4 active DBs in QA/PROD Compose:** `mysql:8.4`, `mongo:7.0`, `redis:7.2-alpine`, and **`postgres:16-alpine` (`keycloak-db`)**. `Qdrant` retired in `GPWP-172` and blocked by `infra/ops/ha-config.test.mjs` | Updated `adr/README.md`, `diagrams/README.md`, and Archify diagram |
| **API Gateway / Edge** | Logical layer boxes showed `API Gateway` inline | `apps/api-gateway` is implemented in Java 21 / Spring Cloud Gateway (15 files incl. CORS/Security tests), but QA/PROD Compose routes `AWS ALB -> EC2 :8080 (backend-lb Nginx) -> backend-1 / backend-2` directly without an inline gateway container | Clarified in `ADR-018`, `diagrams/README.md`, and Archify diagram |
| **Workspace Status** | `ADR-018` listed all `apps/*` and `packages/*` identically | Active code: `backend`, `api-gateway`, `shell`, `mf-catalog`, `public-qr`, `mobile`, `desktop`, `packages/ui`, `packages/contracts`. README-only placeholders: `mf-booking`, `mf-host`, `mf-admin`, `web-ssr`, `api-client`, `auth-store`, `domain-utils`, `wasm-spatial` | Clarified in `ADR-018` and Archify diagram |
| **Observability & CI/CD** | Pending S5 wiring | Backend/Shell Sentry (`GPWP-185`), Site24x7 catalog (`GPWP-185`), `n8n` workflow (`GPWP-187`), CI/CD `functional` + E2E + `k6` (`GPWP-186`) implemented in repo | Documented in Archify diagram & `diagrams/README.md` |
| **Payments (Stripe)** | `ADR-006` listed as Accepted | Implementation in **PR `#102` (`GPWP-182`)** is **open** (not yet merged into `develop`). Adds Flyway `V5` (`stripe_checkout_session_id`) | Marked as `PR #102 open` in `adr/README.md` & Archify diagram |

---

## 2. Repo-Implemented vs. External Pending Actions

| Component | Implemented in Repository | Pending External Action (Authorized Credentials / Access) |
| :--- | :--- | :--- |
| **Cloudflare Edge (`GPWP-184`)** | Compose & CD vars wired (`VITE_API_GATEWAY_URL`, `VITE_KEYCLOAK_*`) | DNS records, SSL/TLS Full (Strict), origin certificates, WAF rules |
| **Keycloak (`GPWP-184`)** | Production mode (`start --import-realm`), Postgres 16 persistence, separated `espacio-qa` / `espacio` realms | Real EC2 secrets (`KEYCLOAK_DB_PASSWORD`, `KEYCLOAK_ADMIN_PASSWORD`) and HTTPS hostname routing |
| **HA Replicas (`GPWP-185`)** | `backend-1` + `backend-2` + Nginx `backend-lb` (`max_fails=3 fail_timeout=10s`, `proxy_next_upstream`) | Multi-AZ second EC2 instance / ECS / ASG registered to ALB Target Group |
| **Sentry & Site24x7 (`GPWP-185`)** | Spring Boot starter (QA `1.0`, PROD `0.2`, `send-default-pii: false`), Shell `RemoteErrorBoundary`, monitor catalog JSON | Sentry project DSNs (`SENTRY_DSN`, `VITE_SENTRY_DSN`), Site24x7 monitor provisioning |
| **n8n (`GPWP-187`)** | Optional `profiles: ["n8n"]`, 8-node workflow JSON, contract verifier + fixtures | Instance activation (`--profile n8n`), SMTP credential binding, real webhook secret |
| **CI/CD & k6 (`GPWP-186`)** | `ci-base-pipeline.yml` (unit, functional, E2E, k6 SHA-256 verified), per-service exact tag check | Live QA/PROD deployment secrets & release-owner (`JuanGuevara90`) merge `qa -> main` |

> **Cross-doc alignment:** `README.md`, `.github/PULL_REQUEST_TEMPLATE.md`, `docs/runbooks/how-to-run-environments.md`, and `docs/sprint5/*` (`S5-SM-02`, `S5-SM-03`, `GPWP-192`) were synced in this branch (`GPWP-183`) and legacy Sprint 3–4 duplicates were removed so the repository maintains a single English source of truth.

---

## 3. Sprint 5 PR Review — SOLID & Hexagonal Compliance

| PR | Ticket | Status | Architectural Assessment | Notes / Follow-Ups |
| :---: | :--- | :---: | :--- | :--- |
| **#98** | `GPWP-184` | Merged | **PASS** | Enforces Keycloak production mode, dedicated Postgres 16 persistence, and separate QA/PROD realms (`espacio-qa`, `espacio`). |
| **#99** | `GPWP-185` | Merged | **PASS** | HA YAML anchors (`x-*-backend-common`), passive Nginx failover, `X-Upstream-Server` scoped to `/actuator/health`, `send-default-pii: false`, Qdrant regression guard (`ha-config.test.mjs`). |
| **#100** | `GPWP-187` | Merged | **PASS** | Isolated optional `n8n` profile, constant-time `x-webhook-secret` check, 401/400/200 branches, JSON Schema contract in `packages/contracts/events/`, zero embedded credentials. |
| **#101** | `GPWP-186` | Merged | **PASS** | Reusable CI gate (`workflow_call`) with minimal explicit secrets (no `secrets: inherit`), SHA-256 verified `k6 v2.4.0`, exact per-service tag validation across `backend`/`shell`/`public-qr`. Follow-ups logged in PR `#101`. |
| **#102** | `GPWP-182` | **Open** *(Author: `Santy4lv`, NOT self-approved)* | **PASS (Hexagonal & SOLID)** with minor non-blocking follow-ups | **See detailed audit below.** |

### Detailed Deep Audit of PR `#102` (`GPWP-182` — Stripe Test Mode)

- **Hexagonal Architecture (Ports & Adapters): PASS**
  - Automated import scan across the PR diff confirms **zero** leaks of `org.springframework`, `jakarta.persistence`, `com.stripe`, or `com.fasterxml` inside `domain/` or `application/`.
  - **Inbound ports (`port/in`):** `CreateDepositCheckoutUseCase`, `HandlePaymentWebhookUseCase`, `RefundDepositUseCase` (**ISP**).
  - **Outbound ports (`port/out`):** `AttendanceDepositRepositoryPort`, `PaymentGatewayPort`, `VisitRequestRepositoryPort`, `DomainAuditLogPort` (**DIP**).
  - **Adapters (`infrastructure`):** `PaymentController`, `StripeWebhookController` (verifies raw JSON HMAC-SHA256 via `Webhook.constructEvent`), `StripePaymentAdapter`, `MySqlAttendanceDepositRepositoryAdapter` (`@Primary @ConditionalOnProperty(name = "spring.datasource.url")`), `InMemoryAttendanceDepositRepositoryAdapter` (**LSP**).
  - **Error mapping:** `GlobalExceptionHandler` properly maps `STRIPE_NOT_CONFIGURED` → `503 SERVICE_UNAVAILABLE`, `PAYMENT_GATEWAY_ERROR` → `502 BAD_GATEWAY`, and duplicate/invalid-state invariants → `409 CONFLICT`.
  - **Persistence:** `V5__align_escrow_for_stripe_checkout.sql` adds `stripe_checkout_session_id` with `UNIQUE` constraint and aligns nullable columns / `ENUM` with `AttendanceDeposit` lifecycle.
- **Minor Non-Blocking Follow-Ups (recommended for author or follow-up PR):**
  1. **Redirect URL allowlist (`CreateCheckoutPayload`):** `successUrl` and `cancelUrl` are accepted from the client request and passed to Stripe. Validate against an origin allowlist or restrict overrides to server-configured URLs.
  2. **Ownership authorization check:** `PaymentController` resolves `actorId` from `X-User-Id` via `AuthenticatedUserResolver`, and `PaymentApplicationService` does not enforce that `actorId` matches `visit.tenantId()` (or privileged role) before creating checkout or requesting refund.
  3. **Shared kernel placement:** `payments.domain.AttendanceDeposit` imports `com.espacio.backend.catalog.domain.DomainInvariantException`; moving `DomainInvariantException` to `shared.domain` removes cross-bounded-context coupling.
  4. **Service cohesion (optional):** `PaymentApplicationService` (316 lines) implements all 3 use cases for the `AttendanceDeposit` aggregate; acceptable today, optionally split webhook handling later as complexity grows.
  5. **Webhook event deduplication:** Idempotency is enforced on deposit state (`isPaidOrRefunded()` / `REFUNDED_100`). Adding a persisted `stripe_event_id` table later would handle out-of-order multi-event replays even more strictly.
