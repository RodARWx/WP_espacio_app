# ESPACIO — Multi-Platform Spatial Evaluation & Verified Visit Scheduling Platform

**Course:** Web Programming 2026–2027 — Universidad Central del Ecuador (Group Project `GPWP`)  
**Confluence Space:** [GPWP — Group Project Documentation](https://sistemas-uce.atlassian.net/wiki/spaces/GPWP)  
**Jira Board:** [GPWP Backlog & Sprints](https://sistemas-uce.atlassian.net/jira/software/projects/GPWP/boards/35)

---

## Architecture Overview

ESPACIO is a multi-platform rental pre-lease platform (Web, Mobile via Capacitor, Desktop via Electron, plus Astro Jamstack public street-QR landing) built on a **Dual Architecture**:
- **Backend:** Java 21 + Spring Boot 3 **Hexagonal Architecture (Ports & Adapters)** + DDD across 4 Bounded Contexts (`identity`, `catalog`, `scheduling`, `billing`) behind a **Spring Cloud API Gateway**.
- **Frontend:** React 19 + TypeScript **Microfrontends (Shell + Vite Module Federation)** using an **MVVM / ViewModel** pattern (`Zustand` + `TanStack Query`), shared Design System tokens, and a Rust **WebAssembly (`.wasm`)** spatial/QR engine.
- **Polyglot Persistence (4 Databases):** MySQL 8.4 (ACID + Transactional Outbox), MongoDB (Spatial Sheets & Audit Logs), Redis (Atomic 10-min `TimeSlot` Locks, Ephemeral QR Tokens & Search Cache), and Vector DB (`Qdrant` / `pgvector` for Embeddings & RAG).
- **Edge, Cloud & Observability (QA & PROD):** Cloudflare (DNS/WAF/SSL Strict) → Load Balancer (AWS ALB / Nginx) → API Gateway → High-Availability Multi-Replica Services on AWS + PaaS Headless CMS (Strapi / Contentful) + Keycloak OIDC/PKCE + Stripe Payments/Refunds + n8n + Sentry.io + Site24x7.

---

## Mono Repo Structure (`GPWP-36 / ARCH-07`)

```text
WP_espacio_app/
├── apps/                        # Deployable applications & platform shells
│   ├── api-gateway/             # Spring Cloud Gateway (routing, CORS, rate limit, security headers)
│   ├── backend/                 # Java 21 + Spring Boot 3 Hexagonal API (REST, Webhooks, WS, GraphQL, MCP, RAG)
│   ├── shell/                   # React 19 + Vite Microfrontend Host Shell (Keycloak PKCE, routing, Sentry)
│   ├── mf-catalog/              # Remote MFE: Dimensional Search, Space-Fit Evaluator, Comparator, AI RAG Drawer
│   ├── mf-booking/              # Remote MFE: TimeSlot Locks, Stripe Escrow Checkout, Dynamic QR Pass, Invoices
│   ├── mf-host/                 # Remote MFE: Landlord Properties (INV-01), TimeSlots, On-Site QR Check-In
│   ├── mf-admin/                # Remote MFE: Admin RBAC Matrix, Escrow Ledger Audit, Observability Health
│   ├── public-qr/               # Astro 5 Jamstack site (street-QR /p/:code + Headless CMS)
│   ├── web-ssr/                 # Optional Next.js Hybrid Rendering app (SSG, ISR, SSR, CSR)
│   ├── mobile/                  # Capacitor 6 mobile wrapper (iOS / Android + MLKit native QR)
│   └── desktop/                 # Electron 33 desktop wrapper (Windows / macOS / Linux + safeStorage)
├── packages/                    # Shared internal libraries & Spec-Driven contracts
│   ├── ui/                      # @espacio/ui — Figma Design System tokens & shared React components
│   ├── auth-store/              # @espacio/auth-store — Singleton Keycloak OIDC PKCE & RBAC store
│   ├── api-client/              # @espacio/api-client — Auto-generated OpenAPI 3.0 TS client + TanStack Query
│   ├── domain-utils/            # @espacio/domain-utils — Pure TS Space-Fit math & QR payload parsers
│   ├── wasm-spatial/            # @espacio/wasm-spatial — Rust + wasm-pack 2D sketch & QR crypto verifier
│   └── contracts/               # SDD Source of Truth: OpenAPI 3.0, GraphQL SDL, Domain Events, MCP schemas
├── infra/                       # Infrastructure as Code, Containers & Observability (QA & PROD)
│   ├── docker/                  # Dockerfiles & docker-compose stacks (local, QA, PROD)
│   ├── aws/                     # AWS ALB/Nginx Load Balancer, HA ECS/EC2, S3, Secrets
│   ├── cloudflare/              # DNS, SSL/TLS Strict, WAF & Rate Limiting policies
│   ├── keycloak/                # espacio-realm export, PKCE clients & RBAC role definitions
│   ├── n8n/                     # Automated notification & operational workflow JSON exports
│   └── observability/           # Sentry.io configs, Site24x7 monitors & k6 load test scripts
├── docs/                        # Versioned architecture diagrams (SVG/PNG) & ADRs (ADR-001..ADR-017)
└── .github/                     # GitHub Actions CI/CD workflows & Dual-Gate PR template
```

---

## GitFlow & Contribution Standards (`GPWP-56 / DEVOPS-07`)

This repository follows strict **GitFlow** aligned with our QA and PROD verification gates:

```text
main (PROD — protected, tagged releases only)
 └── qa (QA / Staging — protected, full CI/CD + E2E + Load Test gate)
      └── develop (Integration — protected, active sprint base)
           ├── feature/GPWP-XX-short-description
           ├── fix/GPWP-XX-short-description
           └── chore/GPWP-XX-short-description
```

### Mandatory Rules
1. **Never commit directly** to `main`, `qa`, or `develop`.
2. Branch off `develop` for all features/docs/chores (`feature/GPWP-<id>-<slug>`) and open a Pull Request back into **`develop`**.
3. Follow **Conventional Commits** in English (e.g., `feat(arch): define monorepo workspace structure (GPWP-36)`).
4. Every PR must pass the **Dual Approval Gate**: **Software Architect** + **QA / Tech Lead**, plus automated CI checks.
5. Promote `develop` → `qa` for QA verification (all 26+1 requirements), and `qa` → `main` only after QA sign-off.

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
| Docker Compose | `docker compose -f infra/docker/docker-compose.local.yml up -d --build` | Start the full local stack (MySQL 8.4, MongoDB, Redis, Qdrant, Keycloak, n8n). |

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
