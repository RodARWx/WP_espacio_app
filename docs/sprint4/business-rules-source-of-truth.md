# Single Source of Truth — Business Definitions & Rules (`GPWP-163`)

**Purpose:** Consolidate the active business rules implemented in the repository (`develop`, end of Sprint 3) and list contradictions found against `README.md`, ADRs, and Confluence. Whenever documentation conflicts, this document defines what is currently enforced in code.

---

## 1. Detected Contradictions (Documentation vs. Current Code)

| Topic | Documentation | Current Code (`develop`) | Active Rule / Status |
| :--- | :--- | :--- | :--- |
| **User Roles** | Confluence `9011201` uses `ROLE_TENANT` and `ROLE_LANDLORD`. Confluence `19660802` (§4) uses `admin`, `owner`, `visitor`. | `BackendSecurityConfig.java` enforces `OWNER` and `ADMIN` (and `.authenticated()` for all other `/api/v1/**` routes). | `OWNER` and `ADMIN` apply at runtime. *Pending team alignment in Keycloak/Confluence.* |
| **Persistence (MySQL / MongoDB)** | `README.md` and Confluence `19660802` (§6) describe MySQL 8.4 and MongoDB persistence. | Flyway migrations (`V1`–`V3`) exist in `db/migration/`, but active `@Repository` adapters are `InMemory*` (`InMemoryPropertyRepositoryAdapter`, `InMemoryMongoAuditRepositoryAdapter`). | Current runtime stores catalog, visits, and audit logs in RAM (`InMemory`). |
| **`Property` States** | Confluence `9011201` (Glossary) lists 4 states: `DRAFT`, `AVAILABLE`, `RENTED`, `ARCHIVED`. | `PropertyStatus.java` defines **5 states**, adding `DELETED`. | All 5 states apply (`DELETED` supports logical soft-delete). |
| **Visits & Stripe** | Confluence `9011201` includes Stripe deposit & refunds; `BackendSecurityConfig.java` permits `POST /api/v1/webhooks/stripe`. | `VisitSchedulingController.java` (`POST /api/v1/visits`) creates visits (`201`) with no payment; no Stripe module exists in `apps/backend`. | On `develop`, visit scheduling runs without Stripe. Stripe is part of Sprint 4 work. |
| **Backend Bounded Contexts** | `README.md` lists 4 contexts: `identity`, `catalog`, `scheduling`, `billing`. | `apps/backend/infrastructure` implements `catalog`, `scheduling`, and `shared` (`identity` is delegated to Keycloak JWT). | Active backend contexts: `catalog`, `scheduling`, and `shared`. |

---

## 2. Active Business Rules (Verified in Code)

- **`INV-01` Property Publication** (`Property.java`): Only a `DRAFT` (non-deleted) property can transition to `AVAILABLE`, requiring at least one positive `RoomDimension` and a complete `AccessSpecification`. Otherwise it throws `DomainInvariantException`.
- **`INV-02` Space-Fit Evaluation** (`SpaceFitEvaluation.java`): Checks `DOOR_WIDTH`, `DOOR_HEIGHT`, `ROOM_HEIGHT`, and `ROOM_AREA` with a default `1.3` circulation factor. Returns `NO_FIT` on any bottleneck, `TIGHT` when `>= 85%` of usable area is required, and `FIT` otherwise.
- **Redis TimeSlot Lock** (`TimeSlotLockPolicy.java`): Atomic `TimeSlot` lock TTL is **10 minutes (`600` seconds)** under key prefix `lock:timeslot`.
- **Mandatory Soft-Delete** (`Property.java`, `VisitSchedulingController.java`): Physical `DELETE` is prohibited. Entities are marked `DELETED` with `deletedAt` in `AuditMetadata`, and active queries filter them out.
- **JWT Security & Swagger** (`BackendSecurityConfig.java`): All `/api/v1/**` routes require a valid Keycloak JWT except `GET /api/v1/public/**`, `/actuator/health`, and `POST /api/v1/webhooks/stripe`. Swagger is public only when `swaggerPublic` is enabled; otherwise it requires `ADMIN`.

---

## 3. Open Decisions for Team Approval (Ioshua / Jhostin)

1. **Roles:** Confirm whether `OWNER` / `ADMIN` (current code) is the official standard or if Keycloak will map `LANDLORD` / `TENANT`.
2. **Persistence:** Confirm whether `InMemory*` adapters remain active for demos or if any flow moves to live MySQL/MongoDB in Sprint 4.
