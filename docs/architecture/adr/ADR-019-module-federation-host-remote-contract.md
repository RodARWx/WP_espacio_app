# ADR-019: React 19 + Vite Module Federation Host/Remote Contract

- **Status:** Accepted
- **Date:** 2026-12-01
- **Jira Ticket:** [GPWP-70](https://sistemas-uce.atlassian.net/browse/GPWP-70) (`ARCH-14`)
- **Related ADRs & Diagrams:** [ADR-013](https://sistemas-uce.atlassian.net/wiki/spaces/GPWP/pages/9076737), `docs/architecture/diagrams/arch-08-microfrontends-module-federation.svg`
- **Owner Role:** Frontend & Architecture (Rodrigo Sango)
- **Requirements:** Req #4 (Microfrontends), Req #15 (Architecture Governance)

---

## Context

ESPACIO's web client is composed of a top-level host shell (`apps/shell`) and four independently deployable federated remotes (`apps/mf-catalog`, `apps/mf-booking`, `apps/mf-host`, `apps/mf-admin`) built with **React 19**, **TypeScript**, **Vite**, and **`@module-federation/vite`**.

Without an explicit Host/Remote contract:
- Duplicate `react` or `react-dom` instances at runtime break Hooks and Context across federation boundaries.
- Remotes could couple directly to `apps/shell` internal state, preventing independent builds and deployments.
- Unversioned `remoteEntry.js` URLs cause breaking runtime mismatches between QA and PROD environments.

---

## Decision

### 1. Federation Topology (Host & Remotes)

| Role | Workspace | Federation Name | Dev Port | Local `remoteEntry.js` | QA / PROD `remoteEntry.js` | Exposed Modules |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| **Host** | `apps/shell` | `shell` | `:5000` | N/A (Host) | `https://app.espacio.app` | Consumes remotes; owns global router, layout, OIDC PKCE init, ErrorBoundaries |
| **Remote 1** | `apps/mf-catalog` | `mf_catalog` | `:5001` | `http://localhost:5001/remoteEntry.js` | `https://cdn.espacio.app/mf-catalog/v1/remoteEntry.js` | `./CatalogRoutes`, `./RagDrawer` |
| **Remote 2** | `apps/mf-booking` | `mf_booking` | `:5002` | `http://localhost:5002/remoteEntry.js` | `https://cdn.espacio.app/mf-booking/v1/remoteEntry.js` | `./BookingRoutes` |
| **Remote 3** | `apps/mf-host` | `mf_host` | `:5003` | `http://localhost:5003/remoteEntry.js` | `https://cdn.espacio.app/mf-host/v1/remoteEntry.js` | `./HostRoutes` |
| **Remote 4** | `apps/mf-admin` | `mf_admin` | `:5004` | `http://localhost:5004/remoteEntry.js` | `https://cdn.espacio.app/mf-admin/v1/remoteEntry.js` | `./AdminRoutes` |

*Note:* Remote entry URLs in `apps/shell` MUST be resolved via environment/manifest configuration (`VITE_MF_CATALOG_URL`, `VITE_MF_BOOKING_URL`, `VITE_MF_HOST_URL`, `VITE_MF_ADMIN_URL`) with localhost defaults for local development and HTTPS CDN URLs for QA/PROD.

---

### 2. Shared Singleton Policy (Zero Duplicate React Instances)

All federation participants (`shell` and every `mf_*` remote) MUST configure `@module-federation/vite` with identical `shared` singleton rules for runtime-critical libraries:

```ts
export const SHARED_FEDERATION_DEPS = {
  react: {
    singleton: true,
    requiredVersion: "^19.0.0",
    strictVersion: true,
  },
  "react-dom": {
    singleton: true,
    requiredVersion: "^19.0.0",
    strictVersion: true,
  },
  "react-router-dom": {
    singleton: true,
    requiredVersion: "^7.0.0",
  },
  "@tanstack/react-query": {
    singleton: true,
    requiredVersion: "^5.0.0",
  },
  "@espacio/auth-store": {
    singleton: true,
    requiredVersion: "0.1.0",
  },
  "@espacio/ui": {
    singleton: true,
    requiredVersion: "0.1.0",
  },
} as const;
```

- **`react` and `react-dom`:** `singleton: true` and `strictVersion: true` guarantee a single React runtime across host and remotes, preventing invalid hook call errors.
- **`@espacio/auth-store` and `@espacio/ui`:** Shared as singletons so Keycloak memory-only session state and CSS design tokens are initialized once by `apps/shell` and read uniformly by remotes.

---

### 3. Remote Entry URLs & Version Contract

1. **Contract Versioning (SemVer):**
   - Each exposed module (`./CatalogRoutes`, `./RagDrawer`, `./BookingRoutes`, `./HostRoutes`, `./AdminRoutes`) follows SemVer (`vMAJOR`).
   - Breaking changes to an exposed component's props/route contract require bumping the major path segment (e.g., `/mf-catalog/v2/remoteEntry.js`) and updating the host manifest in lockstep.
   - Non-breaking additions (`MINOR`/`PATCH`) are deployed behind the same `v1` CDN path with immutable hashed chunk assets and short-TTL `remoteEntry.js` cache headers.
2. **Host-Side Resilience:**
   - Every federated remote mount in `apps/shell` MUST be wrapped in `React.Suspense` and a per-remote `ErrorBoundary` (instrumented with Sentry) so a single unavailable `remoteEntry.js` renders an isolated fallback UI without crashing the shell.

---

### 4. Strict State Isolation (No Direct Host State Imports)

- **Prohibition:** No remote (`apps/mf-*`) may import application state, stores, React contexts, hooks, or internal modules directly from `apps/shell` (`shell/*`). `apps/shell` exposes **zero** federated modules to remotes.
- **Allowed Cross-Boundary Channels:**
  1. **Shared Leaf Singletons:** `@espacio/auth-store` (read-only session/roles/token getter populated by the host) and `@espacio/ui` (design system components and `--espacio-*` CSS variables).
  2. **Typed `CustomEvent` Bus (`espacio:*`):** Asynchronous decoupling for cross-MFE notifications and navigation requests:
     - `espacio:auth:expired` — emitted when a 401/refresh failure occurs so the host triggers OIDC re-authentication.
     - `espacio:toast:notify` — emitted by remotes to display global toast feedback in the shell chrome.
     - `espacio:nav:request` — emitted by remotes to request cross-MFE route transitions via the host router.
     - `espacio:slot:locked` — emitted for WebSocket/Redis 10-minute `TimeSlot` lock synchronization.

---

## Consequences

- **Positive:**
  - Single `react`/`react-dom` instance guaranteed at runtime across `apps/shell` and all remotes.
  - Remotes can be built, tested, and deployed independently as long as they honor the `v1` exposed module and `SHARED_FEDERATION_DEPS` contract.
  - Zero circular dependencies between `apps/shell` and `apps/mf-*`.
- **Trade-off:**
  - Major upgrades to `react`, `react-dom`, or `react-router-dom` must be coordinated across the host and all remotes simultaneously because of `strictVersion` / `singleton` enforcement.
