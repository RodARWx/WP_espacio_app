# ESPACIO — Multi-Platform Spatial Evaluation & Verified Visit Scheduling Platform

**Course:** Web Programming 2026–2027 — Universidad Central del Ecuador (Group Project `GPWP`)  
**Confluence Space:** [GPWP — Group Project Documentation](https://sistemas-uce.atlassian.net/wiki/spaces/GPWP)  
**Jira Board:** [GPWP Backlog & Sprints](https://sistemas-uce.atlassian.net/jira/software/projects/GPWP/boards/35)

---

## Architecture Overview

ESPACIO is a multi-platform rental pre-lease platform (Web, Android Mobile via Capacitor, Windows Desktop via Electron NSIS, plus Astro 5 static public street-QR site) built on a **Dual Architecture**:
- **Backend:** Java 21 + Spring Boot 3 **Hexagonal Architecture (Ports & Adapters)** + DDD across `apps/backend` (`domain`, `application`, `scheduling-lock`, `infrastructure`) and `apps/api-gateway` (Spring Cloud Gateway, implemented in Java; QA/PROD Compose currently routes AWS ALB directly to Nginx HA `backend-lb`).
- **Frontend:** React 19 + TypeScript **Microfrontends (`apps/shell` + Vite Module Federation `apps/mf-catalog`)** using an **MVVM / ViewModel** pattern (`Zustand` + `TanStack Query` + `Zod` / `React Hook Form`), plus shared `@espacio/ui` Design System tokens.
- **Polyglot Persistence (4 Active Databases in QA/PROD):** `MySQL 8.4` (transactional domain + Flyway migrations), `MongoDB 7.0` (immutable domain audit logs & spatial sheets), `Redis 7.2` (atomic 10-min `TimeSlot` reservation lock — `INV-03`), and **`PostgreSQL 16` (`keycloak-db`)** for Keycloak IAM persistence. `Qdrant` was retired from QA/PROD in `GPWP-172`.
- **Edge, Cloud & Observability (QA & PROD):** Cloudflare Edge (DNS/TLS Full Strict/WAF — repo wiring ready in `GPWP-184`, external activation pending) → AWS S3 (static frontends) & AWS ALB → EC2 Docker Compose with Nginx HA LB (`backend-lb`) + 2 Spring Boot replicas (`backend-1`, `backend-2`) + Keycloak 26.0 OIDC/PKCE + Stripe Test Mode (`GPWP-182`, PR `#102`) + optional `n8n` webhook workflow (`GPWP-187`) + Sentry.io + Site24x7 (`GPWP-185`).

---

## Mono Repo Structure (`GPWP-36 / ARCH-07`, Aligned in `GPWP-183`)

```text
WP_espacio_app/
├── apps/                        # Deployable applications & platform wrappers
│   ├── api-gateway/             # Spring Cloud Gateway (Java 21; CORS, JWT, correlation ID, tests)
│   ├── backend/                 # Java 21 + Spring Boot 3 Hexagonal API (domain, application, scheduling-lock, infrastructure)
│   ├── shell/                   # React 19 + Vite Microfrontend Host Shell (Keycloak PKCE, routing, Sentry)
│   ├── mf-catalog/              # Active Remote MFE: Property catalog & dimensional filters
│   ├── public-qr/               # Astro 5 static site (street-QR /p/?code=... lookup)
│   ├── mobile/                  # Capacitor 6 mobile wrapper (Android APK)
│   ├── desktop/                 # Electron 33 desktop wrapper (Windows NSIS installer)
│   └── mf-booking/, mf-host/, mf-admin/, web-ssr/  # Reserved placeholder workspaces (README only)
├── packages/                    # Shared internal libraries & Spec-Driven contracts
│   ├── ui/                      # @espacio/ui — Figma Design System tokens, Storybook & shared React components
│   ├── contracts/               # SDD Source of Truth: OpenAPI 3.0.3, Postman collections & n8n event JSON Schema
│   └── api-client/, auth-store/, domain-utils/, wasm-spatial/  # Reserved placeholder workspaces (README only)
├── infra/                       # Infrastructure as Code, Containers & Observability (QA & PROD)
│   ├── docker/                  # Local Docker Compose stack, Mongo init validators & DockerHub policy
│   ├── aws/                     # QA/PROD Docker Compose (HA replicas + Nginx LB), ALB topology & backup scripts
│   ├── cloudflare/              # Edge DNS, SSL/TLS Full (Strict) & WAF rollout guide
│   ├── keycloak/                # espacio-qa & espacio-prod realm exports & RBAC verification script
│   ├── n8n/                     # Visit/payment notification workflow JSON, fixtures & contract verifier
│   ├── observability/           # Sentry.io wiring, Site24x7 monitor catalog & k6 smoke/load scripts
│   ├── ops/                     # Monorepo audit, CI/CD pipeline verifier, HA config & functional smoke tests
│   └── security/                # OWASP Top 10 repo baseline checker, SSRF allowlist & QA security headers
├── docs/                        # Canonical English docs: ADRs (001–020), Archify/SVG diagrams, runbooks & Sprint 5 reports
└── .github/                     # GitHub Actions CI/CD workflows (Unit, Functional, E2E, k6, OWASP) & PR template
```

---

## GitFlow & Contribution Standards (`GPWP-56 / GPWP-179`)

This repository follows strict **GitFlow** aligned with our QA and PROD verification gates:

```text
main (PROD — protected, release-owner approved by JuanGuevara90)
 └── qa (QA / Staging — protected, full CI/CD + E2E + k6 Load Test gate)
      └── develop (Integration — protected, active sprint base)
           ├── feature/GPWP-XX-short-description
           ├── fix/GPWP-XX-short-description
           ├── docs/GPWP-XX-short-description
           └── ops/GPWP-XX-short-description
```

### Mandatory Rules
1. **Never commit directly** to `main`, `qa`, or `develop`.
2. Branch off `develop` for all features/fixes/docs/ops and open a Pull Request back into **`develop`**.
3. Follow **Conventional Commits** in English (e.g., `docs(arch): align final architecture docs (GPWP-183)`).
4. Every PR into `develop` / `qa` requires **single-approval peer review** plus green automated CI checks (`ci-base-pipeline.yml`, SOLID Checklist Gate, and `owasp-qa-gate.yml`).
5. Promote `develop` → `qa` for QA verification, and `qa` → `main` exclusively with **`JuanGuevara90`** release approval.

---

## Quick Start (Workspace Tooling)

```bash
# Prerequisites: Node.js 22+, pnpm 9+, Java 21 LTS, Maven 3.9+, Docker Desktop
pnpm install
pnpm run lint
pnpm run test
pnpm run build
```
### Workspace Commands (`pnpm` + `Turborepo`)

| Command | Scope | Description |
| :--- | :--- | :--- |
| `pnpm install` | All JS/TS workspaces | Installs dependencies across `apps/*` and `packages/*` using `pnpm-workspace.yaml`. |
| `pnpm turbo run lint build` | JS/TS + Wasm | Runs `lint` and `build` in topological order (`^build`), reusing cached `outputs` (`dist/**`, `.next/**`, `pkg/**`, `build/**`). |
| `pnpm turbo run test` | JS/TS + Wasm | Runs unit tests and caches `coverage/**` outputs. |
| `pnpm turbo run typecheck` | JS/TS | Runs TypeScript type-checking across workspaces. |
| `pnpm run dev` | Persistent | Starts local development servers without caching (`cache: false`). |
| `pnpm run codegen:api` | `@espacio/api-client` | Regenerates typed OpenAPI client from `packages/contracts`. |
| `pnpm run wasm:build` | `@espacio/wasm-spatial` | Compiles Rust spatial/QR module to WebAssembly (`.wasm`). |
| `pnpm run backend:test` / `gateway:test` | Java 21 (Maven) | Runs Maven tests for `apps/backend` and `apps/api-gateway`. |
| `pnpm run infra:up` / `infra:down` | Docker Compose | Starts or stops local DBs and infrastructure containers. |

---

## API Contracts & Postman Workspace (`GPWP-76`)

- **Shared Postman Workspace:** [ESPACIO Phase 2 API](https://www.postman.com/fslincango-2278341/espacio-phase-2-api)
- **Postman Collection & Environments:** [`packages/contracts/postman/`](packages/contracts/postman/README.md) (`espacio-phase2.postman_collection.json`, `LOCAL.postman_environment.json`, `QA.postman_environment.json`)

---

## Local Execution Runbook (`GPWP-99 / GOV-03`)

For full instructions covering **Local**, **QA**, and **Production** (env vars, Docker Compose, GitHub Actions CD, and verification checks), see [`docs/runbooks/how-to-run-environments.md`](docs/runbooks/how-to-run-environments.md).

Run all commands from the repository root on Windows PowerShell unless noted otherwise.

| Component | Command | Purpose |
| --- | --- | --- |
| Backend | `mvn -f apps/backend/pom.xml -pl infrastructure -am spring-boot:run -Dspring-boot.run.profiles=local` | Start the Spring Boot API with the local profile. Health check: `http://localhost:8080/actuator/health`. |
| Web (Shell) | `pnpm --filter shell run dev -- --host 0.0.0.0` | Start the React Microfrontend Host Shell (`http://localhost:5000`). |
| Storybook (`@espacio/ui`) | `pnpm --filter @espacio/ui run storybook` | Serve the Atomic Design component documentation on `http://localhost:6006`. |
| Capacitor | `pnpm --filter @espacio/mobile run build && npx cap sync android && npx cap run android` | Build web assets and run the Android APK against the QA API base URL. |
| Electron | `pnpm --filter @espacio/desktop run build && pnpm --filter @espacio/desktop run electron:dev` | Build `dist/` and run the Desktop executable (`.exe`) against QA. |
| Docker Compose (Local) | `docker compose --env-file infra/docker/.env -f infra/docker/docker-compose.local.yml up -d` | Start local backing services (MySQL 8.4, MongoDB, Redis, Keycloak, n8n; QA/PROD Compose use PostgreSQL 16 for Keycloak and omit Qdrant). |

---

## Storybook & Atomic Design (`GPWP-100 / UIUX-11`)

Storybook is configured inside `packages/ui/` (`@espacio/ui`) with `@storybook/react-vite` and integrated into the `pnpm` workspace. Build it with:

```powershell
pnpm install
pnpm --filter @espacio/ui run build-storybook
```

Component structure:

```text
packages/ui/src/
  components/
    atoms/       Button, Input, Select, Card, Badge
    molecules/   NavBar, Modal, Toast
    organisms/   ComponentGallery
  tokens/espacio-tokens.css
```

All eight generic components (`Button`, `Input`, `Select`, `Card`, `Badge`, `NavBar`, `Modal`, `Toast`) are documented with variants (Default, Hover, Focus, Disabled, Error where applicable) and consume the ESPACIO Tokens defined in `packages/ui/src/tokens/espacio-tokens.css` (`primary/500` `#2563EB`, `primary/600` `#1D4ED8`, neutral scale, Inter typography, 4 px spacing grid, and radius scale).
