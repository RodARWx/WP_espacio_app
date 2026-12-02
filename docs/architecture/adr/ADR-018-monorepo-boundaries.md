# ADR-018: Monorepo Workspace Boundaries (Turborepo + pnpm + Maven)

- **Status:** Accepted
- **Date:** 2026-12-01
- **Ticket:** GPWP-80 (`[ARCH-16]`)
- **Author:** Sebastian Escuntar (Architecture & DevOps/SRE)

## Context
ESPACIO consolidates its frontend microfrontends, multi-platform wrappers, shared TypeScript/Wasm libraries, Java 21 backend services, and infrastructure definitions inside a single monorepo (`WP_espacio_app`). Without explicit workspace boundaries and build-tool ownership, teams risk circular dependencies, duplicated domain logic, and broken CI caching.

## Decision

### 1. Directory Boundaries & Ownership
| Workspace Pattern | Purpose | Primary Owner |
| :--- | :--- | :--- |
| `apps/*` | Deployable frontend & wrapper applications (`shell`, `mf-catalog`, `mf-booking`, `mf-host`, `mf-admin`, `public-qr`, `web-ssr`, `mobile`, `desktop`) and active Java 21 backend services (`apps/api-gateway`, `apps/backend`). | Frontend / Backend |
| `packages/*` | Shared internal leaf libraries (`ui`, `auth-store`, `api-client`, `domain-utils`, `wasm-spatial`, `contracts`). Must remain an acyclic DAG with zero imports from `apps/*` (or future `services/*`). | Architecture / Frontend |
| `services/*` *(Reserved / Future)* | Reserved boundary if bounded-context Java microservices are extracted out of `apps/backend` in future sprints. Currently all Java services live under `apps/api-gateway` and `apps/backend`. | Backend |
| `infra/*` | Infrastructure as Code, Dockerfiles, Docker Compose stacks, AWS/Cloudflare configs, Keycloak realm exports, n8n workflows, and k6/Sentry/Site24x7 observability configs. | DevOps / SRE |

### 2. Build & Cache Ownership (Turborepo + pnpm vs. Maven)
- **pnpm Workspaces + Turborepo (`pnpm-workspace.yaml`, `turbo.json`):**
  - Owns and caches all JavaScript/TypeScript and WebAssembly tasks across `apps/*` (excluding Java modules) and `packages/*`: `lint`, `typecheck`, `build`, `test`, `codegen:api`, and `wasm:build`.
  - Uses deterministic input/output hashing in `turbo.json` so unchanged packages are restored from cache.
- **Maven Reactor (planned root `pom.xml` in `GPWP-86`):**
  - Owns compilation, annotation processing (Lombok + MapStruct), ArchUnit hexagonal checks, JUnit 5/Testcontainers tests, and fat-JAR packaging (`mvn -B verify`, `mvn package`) for the Java 21 modules in `apps/api-gateway` and `apps/backend` (and any future `services/*` modules).
  - Turborepo does **not** cache `.m2` or `target/` artifacts; Maven handles Java incremental compilation and Docker layer caching handles container builds.

### 3. Zero Source Duplication Rule
- No source code, DTOs, or domain invariants (`INV-01`–`INV-05`) may be duplicated across workspaces.
- API schemas live once in `packages/contracts` (OpenAPI 3.0.3 / GraphQL / events) and are generated into `@espacio/api-client` via `pnpm run codegen:api`.
- Shared UI tokens/components live exclusively in `@espacio/ui`, and shared frontend spatial math lives exclusively in `@espacio/domain-utils` / `@espacio/wasm-spatial`.

## Consequences
- **Positive:** Clear ownership in `.github/CODEOWNERS`, fast incremental frontend builds via Turborepo, and clean Java dependency isolation via Maven.
- **Trade-off:** Requires keeping `packages/contracts` synchronized before regenerating `@espacio/api-client` and enforcing boundaries at the PR gate.
