# ADR-020: Frontend MVVM + SOLID Architecture Mapping & UI Token Consumption

- **Status:** Accepted
- **Date:** 2026-12-01
- **Jira Ticket:** [GPWP-73](https://sistemas-uce.atlassian.net/browse/GPWP-73) (`ARCH-15`)
- **Related ADRs & Tickets:** `ADR-013`, `ADR-019` (`GPWP-70`), `GPWP-74` (`FE-11`)
- **Owner Role:** Frontend & Architecture (Rodrigo Sango)
- **Requirements:** Req #10 (Design Principles — SOLID), Req #15 (MVVM & UI Token Governance)

---

## Context

ESPACIO's React 19 microfrontend shell (`apps/shell`) and federated remotes (`apps/mf-*`) require a uniform, testable presentation architecture that:
- Keeps UI rendering decoupled from business logic and HTTP/WebSocket transport details.
- Enforces all five **SOLID** principles across frontend modules.
- Guarantees visual consistency with Figma design tokens without scattering hardcoded hex color literals across components or ViewModels.

---

## Decision

### 1. MVVM + Ports & Adapters Layer Mapping

Every feature module in `apps/shell` (and federated remotes) follows a strict unidirectional dependency chain:

```text
View (.tsx) ──▶ ViewModel (hook) ──▶ Model (domain types/state) ──▶ Repository Port (interface) ◀── Adapter (HTTP / Mock)
```

| Layer | Location Convention | Responsibility | Allowed Dependencies |
| :--- | :--- | :--- | :--- |
| **View** | `src/views/*.tsx` | Pure presentational React 19 components. Renders state and dispatches user intents to the ViewModel. | ViewModel hook, `@espacio/ui` components/tokens |
| **ViewModel** | `src/viewmodels/use*.ts` | Custom React hook managing UI state (`idle`, `loading`, `success`, `error`), validation, and semantic token keys from `@espacio/ui`. | Model, Repository Port interface, `@espacio/ui` token constants |
| **Model** | `src/models/*.ts` | Pure TypeScript domain entities, value objects, and state transition types (`ShellHealthStatus`, `VisitSlot`, etc.). | None (pure TypeScript) |
| **Repository Port** | `src/ports/*.ts` | TypeScript `interface` defining data operations required by the ViewModel (e.g., `WorkspaceRepository`). | Model only (zero `fetch`/`axios` imports) |
| **Adapter** | `src/adapters/*.ts` | Concrete implementation of a Repository Port (e.g., `@espacio/api-client` HTTP adapter, or in-memory test double). | Repository Port, Model, HTTP/WebSocket client |

**Dependency Rule:** `View` and `ViewModel` MUST NEVER import concrete `Adapter` implementations or raw HTTP clients (`fetch`, `axios`) directly. Concrete adapters are wired at the composition root (`App.tsx` / DI container) and injected into the ViewModel.

---

### 2. Concrete Frontend SOLID Examples

| Principle | Concrete ESPACIO Frontend Example |
| :--- | :--- |
| **SRP** *(Single Responsibility)* | `PropertyCatalogView.tsx` only renders JSX using semantic `@espacio/ui` tokens, while `usePropertyCatalogViewModel.ts` exclusively orchestrates loading/error state and filtering without mixing markup or `fetch` calls. |
| **OCP** *(Open/Closed)* | `RemoteMountRegistry` maps route prefixes (`/catalog`, `/booking`, `/host`, `/admin`) to federated remote descriptors (`RemoteConfig[]`). Adding a new remote only appends a descriptor without modifying the shell router component. |
| **LSP** *(Liskov Substitution)* | `HttpWorkspaceRepository` (production API adapter) and `InMemoryWorkspaceRepository` (unit-test adapter) both implement `WorkspaceRepository` and return identical `Promise<WorkspaceSummary>` / typed error contracts, allowing seamless substitution in `useShellWorkspaceViewModel`. |
| **ISP** *(Interface Segregation)* | Instead of a monolithic `AppStore` interface, `@espacio/auth-store` exposes focused selectors (`useAuthSession`, `useUserRoles`), and `WorkspaceHealthPort` defines only `getHealth(): Promise<ShellHealth>` rather than unrelated booking or billing methods. |
| **DIP** *(Dependency Inversion)* | `useShellWorkspaceViewModel(repository: WorkspaceRepository)` depends strictly on the `WorkspaceRepository` TypeScript interface (`src/ports/WorkspaceRepository.ts`), never on `fetch` or `HttpWorkspaceRepository` directly. |

---

### 3. UI & Figma Token Consumption Policy

- **Single Source of Truth:** All Figma design tokens live exclusively in the shared theme package **`@espacio/ui`** (`packages/ui`), exposed as CSS custom properties (`--espacio-primary`, `--espacio-accent`, `--espacio-billing`, `--espacio-surface`, `--espacio-text`, etc.) and typed semantic token keys (`ESPACIO_THEME_TOKENS`).
- **ViewModel & View Rule:** ViewModels and Views MUST consume Figma tokens **only through `@espacio/ui`** (CSS variables or exported token constants/classes).
- **Prohibition:** Hardcoded hex color literals (e.g., `#17324D`, `#20A69A`, `#E67E22`) are **forbidden** inside `apps/shell`, `apps/mf-*`, and ViewModels; they are declared once inside `packages/ui`.

---

## Consequences

- **Positive:**
  - ViewModels can be unit-tested in isolation for both success and failure states by injecting mock/in-memory adapters (no network calls required).
  - Theme updates from Figma propagate across `apps/shell` and all remotes by updating `packages/ui` once.
- **Trade-off:**
  - Every data-fetching feature requires defining a Port interface and Adapter alongside the ViewModel, adding minor boilerplate in exchange for testability and strict DIP compliance.
