# Real Scope Consistency Matrix (`GPWP-164`)

**Purpose:** Classify every module in the `WP_espacio_app` monorepo against its real implementation status on `develop` for the Sprint 4 closing meeting.

**Status Legend:**
- `Active & Integrated`: Implemented, tested, and wired into the live flow.
- `Partial / Sprint 5`: Exists partially (config, migrations, or wrapper) or has a Sprint 4 PR pending merge into `develop`.
- `Discarded`: Placeholder only (1 file / docs only) or unused container with zero application code.

---

## 1. Databases & Caching

| Module / Service | Classification | Evidence on `develop` | Notes / Pending Alignment |
| :--- | :--- | :--- | :--- |
| **Redis 7.2** | `Active & Integrated` | `apps/backend/scheduling-lock`, `RedisVisitLockAdapter.java`, Docker Compose. | Enforces 10-min (`600s`) `TimeSlot` locks. |
| **MySQL 8.4** | `Partial / Sprint 5` | Flyway migrations `V1`–`V3` exist, but `develop` still runs `InMemory*` adapters. | Jhostin's JPA migration (`GPWP-151`/`152`) pending merge/deploy (`GPWP-174`). |
| **MongoDB 7.0** | `Partial / Sprint 5` | `infra/docker/mongo-init` exists, but `develop` still runs `InMemoryMongoAuditRepositoryAdapter.java`. | Jhostin's Mongo audit migration (`GPWP-153`) pending merge/deploy. |
| **Qdrant (Vector DB)** | `Discarded` | Defined in `docker-compose.local.yml`, `0` `*Qdrant*` files in `apps/backend`. | Align with Rodrigo (`GPWP-172` ghost-service cleanup). |

---

## 2. Backend, Gateway & Integrations

| Module / Service | Classification | Evidence on `develop` | Notes / Pending Alignment |
| :--- | :--- | :--- | :--- |
| **`apps/api-gateway`** | `Active & Integrated` | 15 tracked files; Spring Cloud Gateway routing (`/api/v1/**`) and CORS. | Active entry point for frontend/clients. |
| **`apps/backend` (`catalog`, `scheduling`, `shared`)** | `Active & Integrated` | 70 tracked files; REST controllers, `INV-01`/`INV-02`, Keycloak JWT security. | Core API running in QA/PROD. |
| **Stripe (`billing`)** | `Partial / Sprint 5` | Only `POST /api/v1/webhooks/stripe` `permitAll()` in `BackendSecurityConfig.java`; `0` Stripe Java files on `develop`. | Confirm Sprint 4/5 delivery status with Ioshua. |
| **RAG / LLM / Embeddings** | `Discarded` | Architecture diagrams in `docs/` only; `0` implementation files in `apps/backend`. | Not part of live runtime. |

---

## 3. Frontend & Multi-Platform Clients

| Module / App | Classification | Evidence on `develop` | Notes / Pending Alignment |
| :--- | :--- | :--- | :--- |
| **`apps/shell`** | `Active & Integrated` | 46 tracked files; React 19, Vite Module Federation, Zustand, TanStack Query offline-first. | Main web host app. |
| **`apps/mf-catalog`** | `Active & Integrated` | 8 tracked files (`CatalogRoutes.tsx`, `vite.config.ts`). | Remote MFE loaded by `shell` (`GPWP-159` validation). |
| **`apps/public-qr`** | `Active & Integrated` | 13 tracked files; Astro 5 `/p/[code].astro` + tests (currently `inMemoryQrListingRepository.ts`). | Santiago (`GPWP-160`) wiring to live backend endpoint (`GPWP-146`). |
| **`apps/mobile`** (Capacitor) | `Partial / Sprint 5` | 56 tracked files (`android/`, `capacitor.config.ts`); wraps `shell` build. | No custom native modules; confirm scope with Santiago (`GPWP-162`). |
| **`apps/desktop`** (Electron) | `Partial / Sprint 5` | 4 tracked files (`electron/main.cjs`, `copy-dist.mjs`); wraps `shell` build. | Minimal desktop shell; confirm scope with Santiago (`GPWP-162`). |
| **`apps/mf-booking`** | `Discarded` | 1 tracked file (placeholder only). | Visit booking lives inside `apps/shell`. |
| **`apps/mf-host`** | `Discarded` | 1 tracked file (placeholder only). | No implementation. |
| **`apps/mf-admin`** | `Discarded` | 1 tracked file (placeholder only). | No implementation. |
| **`apps/web-ssr`** (Next.js) | `Discarded` | 1 tracked file (placeholder only). | Optional requirement not implemented. |

---

## 4. Shared Packages & Infrastructure

| Module | Classification | Evidence on `develop` | Notes / Pending Alignment |
| :--- | :--- | :--- | :--- |
| **`packages/ui`** | `Active & Integrated` | 25 tracked files; `@espacio/ui` components, Storybook, `espacio-tokens.css`. | Shared UI library. |
| **`packages/contracts`** | `Active & Integrated` | 12 tracked files; OpenAPI specs and Postman collection/environments. | API contract reference. |
| **`packages/api-client`, `auth-store`, `domain-utils`, `wasm-spatial`** | `Discarded` | 1 tracked file each (placeholders only; `0` Rust/Wasm code). | Logic lives inside `apps/shell` or was not built. |
| **`infra/docker`, `aws`, `keycloak`, `security`** | `Active & Integrated` | 11 + 8 + 5 + 6 tracked files; Compose stacks, AWS S3/EC2/ALB CD, OWASP checks. | Active deployment & IAM stack. |
| **`infra/cloudflare`** | `Partial / Sprint 5` | 1 tracked file (`README.md`). | Rodrigo defining real route (`GPWP-173`). |
| **`infra/observability`** (Sentry) | `Partial / Sprint 5` | 2 tracked files (`README.md`, `sentry-wiring.mjs`). | Confirm cleanup vs. active wiring with Rodrigo (`GPWP-172`). |
| **`infra/n8n`** | `Discarded` | 1 tracked file (`README.md`); container in Compose with no workflow JSONs or backend integration. | No automated workflows implemented. |
