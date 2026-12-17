# Guía de Defensa Técnica Frontend e Inventario Real de Módulos (`GPWP-162` / `S4-FE-07`)

- **Jira Ticket:** `GPWP-162` (`[S4-FE-07] Inventory of Out-of-Scope Frontend Modules and Defense Guide`)
- **Owner:** Santiago Lincango (`@Santy4lv`)
- **Alineación cruzada:** `docs/sprint4/scope-consistency-matrix.md` (`GPWP-164`, PR #65), `docs/sprint4/environments-and-ports.md` (`GPWP-170`, PR #64), `docs/sprint4/ui-consistency-audit.md` (`GPWP-165`, PR #66) y matriz RBAC/CORS (`GPWP-145`, PR #67).

---

## 1. Inventario Oficial de Módulos Frontend y Paquetes Compartidos

### 1.1 Aplicaciones Frontend (`apps/*`)

| Módulo | Clasificación Real | Evidencia en Código | Alcance y Estado en Sprint 4 |
| :--- | :--- | :--- | :--- |
| **`apps/shell`** | **Activo e Integrado** | React 19 + Vite Module Federation Host (`src/App.tsx`, `GatewayClient.ts`, `keycloakOidc.ts`, Zustand + TanStack Query `offlineFirst`, 9 suites / 38 tests en PR #62, #63, #68) | Aplicación web principal. Navegación limpia por rutas (`/catalog`, `/visits`, `/space-fit`, `/workspace`), autenticación OIDC PKCE (`S256`) y cola offline. |
| **`apps/mf-catalog`** | **Activo e Integrado** | Remote Module Federation (`CatalogRoutes.tsx`, `vite.config.ts`) exponiendo `./CatalogRoutes` | Conectado a `GET /api/v1/properties` con filtro por zona/título, manejo de `401`/`403` y empaquetado en mismo origen (`/mf-catalog/remoteEntry.js`) para S3 + Nginx en PR #68 (`GPWP-159`). |
| **`apps/public-qr`** | **Activo e Integrado** | Astro 5 estático (`src/pages/p/index.astro`, `HttpQrListingRepository.ts`, `nginx.conf`, 9 tests en PR #69) | Migrado a `output: "static"` compatible con AWS S3 y Nginx (`Dockerfile`); consulta `GET /api/v1/public/properties/{code}` con estados `200`, `404` y `503` (`GPWP-160`). |
| **`apps/mobile`** | **Parcial / Wrapper** | Capacitor Android (`android/`, `capacitor.config.ts`, `package.json`: `sync:qa`, `build:apk`) | Empaquetador móvil de `apps/shell/dist` sin módulos nativos propios ni pipeline CI móvil dedicado en Sprint 4. |
| **`apps/desktop`** | **Parcial / Wrapper** | Electron (`electron/main.cjs`, `scripts/copy-dist.mjs`, `package.json`: `prepare:dist`, `start`, `build:exe`) | Empaquetador desktop mínimo de `apps/shell/dist` sin integraciones nativas extra en Sprint 4. |
| **`apps/mf-booking`** | **Fuera de Alcance (Placeholder)** | 1 archivo (`README.md`) | La reserva y agendamiento de visitas (`GPWP-118`, `GPWP-161`) reside en `apps/shell/src/views/VisitSchedulingView.tsx` (`/visits`). |
| **`apps/mf-host`** | **Fuera de Alcance (Placeholder)** | 1 archivo (`README.md`) | El rol de host Module Federation lo cumple `apps/shell`. |
| **`apps/mf-admin`** | **Fuera de Alcance (Placeholder)** | 1 archivo (`README.md`) | Sin implementación en Sprint 4; administrado fuera del alcance MVP. |
| **`apps/web-ssr`** | **Fuera de Alcance (Placeholder)** | 1 archivo (`README.md`) | Portal Next.js opcional no implementado; el acceso público SEO/QR lo cubre `apps/public-qr`. |

### 1.2 Paquetes Compartidos (`packages/*`)

| Paquete | Clasificación Real | Evidencia en Código | Alcance y Estado en Sprint 4 |
| :--- | :--- | :--- | :--- |
| **`packages/ui`** | **Activo e Integrado** | 25 archivos (`espacio-tokens.css`, componentes Storybook en `src/components/`, `ESPACIO_THEME_TOKENS`) | Fuente de tokens CSS consumida por `apps/shell`; exportación completa de componentes React (`Button`, `Input`, `Select`, `Card`, `Badge`, `NavBar`, `Modal`, `Toast`) auditada en `GPWP-165` (PR #66) para unificación en `GPWP-166`. |
| **`packages/contracts`** | **Activo e Integrado** | `openapi/espacio-openapi-v2.yaml` + colección y entornos Postman | Referencia contractual SDD de endpoints y esquemas. |
| **`packages/api-client`** | **Fuera de Alcance (Placeholder)** | 1 archivo (`README.md`) | El cliente HTTP real vive en `apps/shell/src/adapters/GatewayClient.ts`. |
| **`packages/auth-store`** | **Fuera de Alcance (Placeholder)** | 1 archivo (`README.md`) | El estado de sesión y flujo OIDC PKCE viven en `apps/shell/src/stores/useShellStore.ts` y `apps/shell/src/auth/keycloakOidc.ts`. |
| **`packages/domain-utils`** | **Fuera de Alcance (Placeholder)** | 1 archivo (`README.md`) | Las validaciones y reglas de UI viven en `apps/shell/src/schemas/`. |
| **`packages/wasm-spatial`** | **Fuera de Alcance (Placeholder)** | 1 archivo (`README.md`), `0` código Rust/Wasm | Evaluación `Space-Fit` (`INV-02`) ejecutada mediante contrato backend/vista en `apps/shell`. |

---

## 2. Registro de Inconsistencias FE↔BE y Despliegue Detectadas

| ID | Inconsistencia Detectada | Impacto | Estado / Resolución |
| :--- | :--- | :--- | :--- |
| **FE-INC-01** | `HttpVisitSchedulingRepository` consume `POST /api/v1/visits` (`ScheduleVisitRequest`), mientras el lock distribuido Redis de 10 min (`INV_03_SLOT_LOCKED` / HTTP `409`) vive en `POST /api/v1/time-slots/{timeSlotId}/visit-requests`. | Una colisión directa sobre `/visits` sin capa de `time-slots` no dispara el lock Redis actual en backend. | **Decisión Sprint 4 (`GPWP-161`):** Se mantiene `POST /api/v1/visits` con banner `409` y preservación de formulario en `VisitSchedulingView` (PR #68); migración a flujo de 2 pasos con `timeSlotId` planificada para Sprint 5. |
| **FE-INC-02** | `apps/mf-catalog` no se compilaba ni desplegaba en `apps/shell/Dockerfile`, `cd-qa-deploy.yml` ni `cd-prod-deploy.yml` (`shell` buscaba `http://localhost:5001/remoteEntry.js` en S3). | `/catalog` caía siempre en `RemoteErrorBoundary` fuera de local, y `RemoteErrorBoundary` no mostraba un fallback funcional. | **Resuelto en PR #68 (`GPWP-159`):** `mf-catalog` se compila con `VITE_MF_CATALOG_BASE=/mf-catalog/` dentro de `shell/dist/mf-catalog/` (mismo origen, cero CORS) y `RemoteErrorBoundary` degrada a `PropertyCatalogView` con botón de reintento. |
| **FE-INC-03** | `apps/public-qr/astro.config.mjs` tenía `output: "server"` (`@astrojs/node`), incompatible con `apps/public-qr/Dockerfile` (Nginx) y `aws s3 sync` en QA/PROD, y usaba datos en memoria. | El build SSR no generaba `dist/index.html` para Nginx/S3 ni consultaba MySQL. | **Resuelto en PR #69 (`GPWP-160`):** Astro cambiado a `output: "static"`, `nginx.conf` rutea `/p/*` a `/p/index.html`, `index.astro` incluye fallback S3 y `HttpQrListingRepository` consulta `GET /api/v1/public/properties/{code}`. |
| **FE-INC-04** | El botón `"Schedule Verified Visit"` en `apps/public-qr` apuntaba a `/booking?code=...` (ruta inexistente en `shell`). | Enlace roto al pasar del QR público al flujo de reserva. | **Resuelto en PR #69 (`GPWP-160`):** Actualizado a `${PUBLIC_SHELL_URL}/visits?propertyCode=...`. |
| **FE-INC-05** | `apps/public-qr` (`GPWP-160`) depende de que backend implemente `GET /api/v1/public/properties/{code}` (`GPWP-146`). | Hasta mergear `GPWP-146`, el endpoint público devuelve `404` en QA/PROD. | **Bloqueo externo documentado:** Permitido en `BackendSecurityConfig` (`permitAll()`), pendiente implementación de endpoint en `PropertyCrudController` (`GPWP-146`). |
| **FE-INC-06** | `GET /api/v1/properties` requiere Bearer JWT en `BackendSecurityConfig` (confirmado en PR #67 / `GPWP-145`). | Usuarios sin sesión en `/catalog` reciben `401`. | **Mitigado en PR #62 y PR #68:** `GatewayClient` propaga el error auth a `AuthSessionBar` y `CatalogRoutes` muestra alerta explícita guiando a iniciar sesión con Keycloak. |
| **FE-INC-07** | Login PKCE en vivo (`GPWP-158`, PR #63) requiere instancia Keycloak QA accesible por HTTPS y `redirectUris` registrados para los orígenes S3/ALB (`GPWP-171`). | El login interactivo no puede completarse end-to-end contra QA sin URL/realm desplegados. | **Pendiente de infra (`GPWP-171` / `GPWP-174`):** Flujo PKCE (`S256`) validado localmente con `33/33` tests en `authSessionBar.test.tsx`. |
| **FE-INC-08** | `README.md` indicaba scripts genéricos (`build`, `electron:dev`) para `@espacio/mobile` y `@espacio/desktop`, distintos a los definidos en sus `package.json` (`sync:qa`/`build:apk` y `prepare:dist`/`start`/`build:exe`). | Confusión al compilar wrappers locales. | **Documentado:** Referenciar los scripts reales en `apps/mobile/package.json` y `apps/desktop/package.json`. |
| **FE-INC-09** | `packages/ui/src/index.ts` solo exporta `ESPACIO_THEME_TOKENS`, sin re-exportar los átomos/moléculas de Storybook. | `apps/shell`, `mf-catalog` y `public-qr` conservan estilos inline. | **Auditado en PR #66 (`GPWP-165`):** Checklist priorizado listo para unificación en `GPWP-166`. |

---

## 3. Guía de Defensa Técnica (Preguntas Frecuentes — Q&A)

### 3.1 ¿Cómo se aplica MVVM y Arquitectura Hexagonal en el Frontend (`apps/shell`)?
- **Model / Domain (`src/models/`, `src/schemas/`):** Tipos puros de propiedad/visita y esquemas `Zod` (`visitSchedulingSchema`, `phase2Forms.schema.ts`) sin dependencias de red ni UI.
- **Ports (`src/ports/`):** Interfaces estables (`CatalogRepository`, `VisitSchedulingRepository`, `WorkspaceRepository`) que definen contratos sin exponer detalles de `fetch` o HTTP.
- **Adapters (`src/adapters/`):** Implementaciones concretas (`GatewayClient`, `HttpCatalogRepository`, `HttpVisitSchedulingRepository`, `HttpWorkspaceRepository`, `HttpQrListingRepository` en `public-qr`) responsables de serialización, headers (`Authorization`, `X-Correlation-ID`, `Idempotency-Key`) y traducción de `ProblemDetail` (`401`, `403`, `409`, `410`, `422`).
- **ViewModel (`src/viewmodels/`, `src/hooks/`):** Hooks (`useVisitSchedulingViewModel`, `usePropertyCatalog`) que orquestan estado de red/mutación, clasificación de errores (`isConflictError`) e invalidación de caché sin JSX.
- **View (`src/views/`, `src/components/`):** Componentes declarativos (`VisitSchedulingView`, `PropertyCatalogView`, `AuthSessionBar`) que consumen exclusivamente el contrato del ViewModel.

### 3.2 ¿Cómo funciona el estado en 3 niveles y el soporte Offline-First?
1. **Nivel 1 — Estado local efímero (`React Hook Form` / `useState`):** Controla inputs del formulario, validación síncrona con `zodResolver` y preservación de campos si falla un envío (`409`).
2. **Nivel 2 — Estado global de cliente (`Zustand` — `useShellStore`):** Almacena sesión Keycloak (`authSession`), filtros (`searchQuery`), propiedad seleccionada (`selectedPropertyId`) y estado de red (`isOnline`, `pendingMutationsCount`, `lastSyncedAt`), evitando cascadas de re-renders por `useContext`.
3. **Nivel 3 — Estado asíncrono de servidor (`TanStack Query` + `createSyncStoragePersister`):**
   - `networkMode: "offlineFirst"` tanto en `queries` como en `mutations` (`src/state/queryClient.ts`).
   - Persistencia en `localStorage` (`ESPACIO_TANSTACK_QUERY_CACHE`) con retención de 24 horas.
   - `setupOfflineSyncBridge` escucha eventos `offline`/`online` del navegador, actualiza `onlineManager` y ejecuta `queryClient.resumePausedMutations()` automáticamente al reconectar.

### 3.3 ¿Cómo funciona Module Federation (`shell <-> mf-catalog`) y su resiliencia?
- `apps/shell` actúa como host y `apps/mf-catalog` expone `./CatalogRoutes` con `remoteEntry.js` mediante `@module-federation/vite`.
- **Singletons compartidos:** `react` (`^19.0.0`, `strictVersion: true`), `react-dom` (`^19.0.0`, `strictVersion: true`) y `react-router-dom` (`^7.0.0`) para evitar múltiples instancias de React en memoria.
- **Despliegue unificado sin CORS:** En Docker/S3 QA y PROD, `@espacio/mf-catalog` se compila con `VITE_MF_CATALOG_BASE=/mf-catalog/` y se copia a `apps/shell/dist/mf-catalog/`, mientras `shell` apunta a `VITE_MF_CATALOG_URL=/mf-catalog/remoteEntry.js`.
- **Resiliencia ante fallos:** `<RemoteErrorBoundary fallback={<PropertyCatalogView repository={catalogRepository} />}>` aísla errores de red/carga del remoto, muestra un aviso con botón **Retry remote** y mantiene operativo el catálogo en vivo usando el adaptador del host.

### 3.4 ¿Por qué OIDC Authorization Code + PKCE (`S256`) y qué medidas OWASP aplica el Frontend?
- **Cero secretos en navegador:** Al ser una SPA pública, `keycloakOidc.ts` genera un `code_verifier` aleatorio (`crypto.getRandomValues`), calcula el desafío `SHA-256` Base64URL (`code_challenge_method=S256`) y valida el parámetro `state` en el callback para mitigar CSRF/intercepción de códigos.
- **Persistencia acotada:** Los tokens se almacenan en `sessionStorage` (`ESPACIO_KEYCLOAK_AUTH_SESSION`) validando `exp` del JWT antes de restaurar sesión.
- **Protección XSS / SSRF en `public-qr`:** Los códigos QR se validan contra `/^[A-Za-z0-9][A-Za-z0-9-]{2,63}$/` antes de construir URLs con `encodeURIComponent`, y `p/index.astro` renderiza respuestas del backend exclusivamente con `textContent` (cero `innerHTML`).

---

## 4. Resumen de Evidencia y Pull Requests de Frontend (Sprint 4)

| PR / Documento | Tickets Cubiertos | Verificación Ejecutada |
| :--- | :--- | :--- |
| **PR #62** (`apps/shell`) | `GPWP-156`, `GPWP-157` | Separación de rutas (`/catalog`, `/visits`, `/space-fit`, `/workspace`), alineación DTOs `PropertyResponse`/`VisitResponse`, `5/5` checks CI en verde. |
| **PR #63** (`apps/shell`) | `GPWP-158` | Flujo Keycloak OIDC Authorization Code + PKCE (`S256`) en `AuthSessionBar` y `keycloakOidc.ts`. |
| **PR #68** (`apps/shell`, `apps/mf-catalog`, `docs/sprint4/fe-06-offline-zod-evidence.md`) | `GPWP-159`, `GPWP-161` | `shell` lint (0 errores), `typecheck`, **`9/9` archivos / `38/38` tests** en Vitest (`moduleFederation.test.tsx`, `visitScheduling.test.tsx`, `visitScheduling.offline.test.tsx`), build real `remoteEntry.js` + `shell`, `17/17` tests seguridad/ops y `4/4` `monorepo-audit.mjs`. |
| **PR #69** (`apps/public-qr`) | `GPWP-160` | `astro check` (0 errores/warnings), **`9/9` tests** en `public-qr-route.test.ts`, build estático `dist/index.html` y `dist/p/index.html` compatible con S3 + Nginx. |
| **Esta PR** (`docs/sprint4/defense-frontend.md`) | `GPWP-162` | Consolidación de inventario real, inconsistencias FE↔BE y respuestas técnicas para defensa Sprint 4; `17/17` tests seguridad/ops y `4/4` `monorepo-audit.mjs`. |
