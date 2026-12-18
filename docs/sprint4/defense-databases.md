# Tablero Centralizado de Inconsistencias y Guía de Defensa de Bases de Datos (`GPWP-155` / `S4-SM-07`)

- **Jira Ticket:** `GPWP-155` (`[S4-SM-07] Inconsistency Tracking Board and Database Defense Guide`)
- **Responsable:** Jhostin Molina (`@Jahxs` / Scrum Master & Persistencia/BD)
- **Fecha de cierre Sprint 4:** 2026-12-17
- **Referencias cruzadas:**
  - `docs/sprint4/S4-DB-02-migration-audit.md` (`GPWP-150`)
  - `docs/sprint4/S4-DB-06-redis-seed-qdrant-decision.md` (`GPWP-154`)
  - `docs/sprint4/scope-consistency-matrix.md` (`GPWP-164`)
  - `docs/sprint4/defense-backend.md` (`GPWP-148`)
  - `docs/sprint4/defense-frontend.md` (`GPWP-162`)
  - `docs/sprint4/defense-ba-ux-qa.md` (`GPWP-169`)
  - `docs/sprint4/defense-devops-cicd.md` (`GPWP-176`)

---

## Parte A — Tablero Centralizado de Inconsistencias (5 Integrantes)

Consolidado oficial para la reunión de cierre del **17 de diciembre de 2026**, alineando los hallazgos reales verificados sobre `develop`:

| ID | Frente / Responsable | Inconsistencia Detectada | Ticket(s) / PR(s) | Estado Final (`develop`) | Resolución / Decisión |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **INC-DB-01** | **BD / Persistencia** (`Jhostin Molina`) | Migraciones `V1`/`V2` no tenían tabla `time_slots`, faltaban columnas de `Property` (`rooms`, `accessSpecification`) y `VisitRequest` (`visitor_name`, `notes`, `lock_ttl_minutes`, `lock_key`), y `owner_id`/`time_slot_id` eran `NOT NULL`. | `GPWP-150` (PR #53) | **Resuelto en `develop`** | Se creó `V3__align_schema_with_domain_models.sql` (+ `U3`) alineando el esquema relacional con el dominio Java. |
| **INC-DB-02** | **BD / Persistencia** (`Jhostin Molina` + `Rodrigo Sango`) | Al migrar repositorios de `InMemory` a JPA/MySQL, las columnas `CHAR(36)` y `ENUM` generaban discrepancias de validación en Hibernate/MySQL 8.4, y `espacio_db` compartida con Keycloak requería baseline de Flyway. | `GPWP-151` (PR #54), `GPWP-152`, `GPWP-174` (PR #81) | **Resuelto en `develop`** | Activos `MySqlPropertyRepositoryAdapter`, `MySqlTimeSlotRepositoryAdapter` y `MySqlVisitRequestRepositoryAdapter` (`@Primary`); `GPWP-174` alineó `CHAR(36)`/`ENUM` y `baseline-on-migrate: true`. |
| **INC-DB-03** | **BD / Persistencia** (`Jhostin Molina`) | `DomainAuditLogPort` seguía en memoria (`InMemoryMongoAuditRepositoryAdapter`), perdiendo trazabilidad al reiniciar y sin validar el `$jsonSchema` de `01-init-schema.js`. | `GPWP-153` (PR #56) | **Resuelto en `develop`** | Creado `MongoDomainAuditLogAdapter` (`@Primary`) + `DomainAuditLogDocument` mapeado a `domain_audit_logs` con soft-delete lógico. |
| **INC-DB-04** | **BD & DevOps** (`Jhostin Molina` + `Rodrigo Sango`) | Base MySQL arrancaba vacía sin datos demo; servicio `Qdrant` levantado en Compose sin código alguno en `apps/backend` y marcándose `unhealthy` en local. | `GPWP-154` (PR #57), `GPWP-172` | **Resuelto en `develop`** | Creado seed idempotente `V4__seed_qa_properties_and_timeslots.sql`; **Qdrant** retirado de QA/PROD (`GPWP-172`) y documentado como fuera de alcance MVP. |
| **INC-BE-01** | **Backend** (`Gabriel Reinoso`) | Faltaban reglas de negocio (`INV-01`/`INV-02` estrictos, fechas futuras y unicidad de slots), endpoint público QR (`/api/v1/public/properties/{code}`), RBAC real y contratos OpenAPI/Postman sincronizados. | `GPWP-142`..`148` (PR #60, #61, #67, #72, #73, #74, #75) | **Resuelto en `develop`** | Endurecidos `CatalogApplicationService` y `SchedulingApplicationService`, agregado `PublicPropertyController`, `AuthenticatedUserResolver` y contratos sincronizados. |
| **INC-FE-01** | **Frontend** (`Santiago Lincango`) | `apps/mf-catalog` y `apps/public-qr` dependían de mocks locales o puertos separados en S3; módulos `mf-booking`, `mf-host`, `mf-admin`, `web-ssr` y `wasm-spatial` eran placeholders. | `GPWP-159`..`162` (PR #68, #69) | **Resuelto / Alcance cerrado** | `mf-catalog` empaquetado en mismo origen (`/mf-catalog/remoteEntry.js`), `public-qr` en modo estático conectado al backend y `VisitSchedulingView` unificado en `apps/shell`; placeholders declarados fuera de alcance. |
| **INC-UX-01** | **BA / UX / QA** (`Sebastian Escuntar`) | Exportaciones rotas en `packages/ui`, mezcla de React 18/19 en `shell`, inconsistencia visual respecto a `#2563EB` y documentos que mostraban adaptadores `InMemory` antes de los últimos merges de BD. | `GPWP-163`..`169` (PR #65, #66, #71, #77) | **Resuelto en `develop`** | Unificados tokens y componentes en `packages/ui`, deduplicado React 19 y sincronizada esta matriz final tras los merges de `GPWP-152`/`153`/`154`/`174`. |
| **INC-OPS-01** | **DevOps / CI-CD** (`Rodrigo Sango`) | `api-gateway` sin uso frente al ALB en QA/PROD, Keycloak/SENTRY/Cloudflare desalineados y `ALB :8080` devolviendo `503` antes de actualizar despliegues QA/PROD. | `GPWP-170`..`176` (PR #64, #76, #78, #80) | **Resuelto en `develop` / Despliegue QA-PROD por CD** | ALB rutea directo a `backend:8080` (`GPWP-171`), removidos `Qdrant` y `SENTRY_DSN` de QA/PROD (`GPWP-172`), `Cloudflare` diferido a Sprint 5 (`GPWP-173`) y workflows CD sincronizados (PR #80). |

> **Nota de cierre (17 de diciembre):** Los documentos `scope-consistency-matrix.md` (`GPWP-164`) y `defense-backend.md` (`GPWP-148`) se redactaron previo a los merges de `GPWP-152`/`153`/`154`/`174`. Sobre el `develop` actual (`2a4d103`), **MySQL 8.4, MongoDB 7.0 y Redis 7.2 ya están integrados y activos** detrás de `spring.datasource.url` y `spring.data.mongodb.uri`, con `InMemory*` únicamente como fallback para pruebas unitarias aisladas.

---

## Parte B — Guía de Defensa Técnica de Bases de Datos

### 1. Arquitectura de Persistencia Políglota Real (3 Motores Activos)

| Motor | Rol en ESPACIO | Tablas / Colecciones / Llaves | Evidencia en Código |
| :--- | :--- | :--- | :--- |
| **MySQL 8.4 LTS** | Fuente de verdad transaccional (ACID) para catálogo y agenda | `properties`, `time_slots`, `bookings`, (`escrow_accounts` reservada), `flyway_schema_history` | `PropertyJpaEntity`, `TimeSlotJpaEntity`, `VisitRequestJpaEntity`, `MySql*RepositoryAdapter`, `V1`–`V4` |
| **MongoDB 7.0** | Bitácora inmutable de auditoría de eventos de dominio | `domain_audit_logs` (TTL 365 días, validador `$jsonSchema`) | `DomainAuditLogDocument`, `MongoDomainAuditLogAdapter`, `infra/docker/mongo-init/01-init-schema.js` |
| **Redis 7.2** | Bloqueo distribuido atómico de 10 minutos (`INV-03`) | `lock:timeslot:{spaceId}:{date}:{slot}` (`TTL = 600s`) | `RedisTimeSlotLockAdapter`, `TimeSlotLockPolicy`, `RedisVisitLockAdapter` |
| **Qdrant (Descartado MVP)** | Vector DB / RAG (sin implementación backend) | N/A (`0` archivos en `apps/backend`) | Retirado de QA/PROD en `GPWP-172` y documentado en `S4-DB-06` |

### 2. MySQL 8.4 + Flyway (`V1` → `V4`) y Mapeo Hexagonal
- **Versionado sin pérdida (`V1`–`V4` + `U1`–`U4`):**
  - `V1`: esquema inicial (`properties`, `bookings`, `escrow_accounts`).
  - `V2`: columnas de auditoría (`user_id`, `updated_by`, `deleted_at`) y estado `DELETED`.
  - `V3` (`GPWP-150`): crea la tabla faltante `time_slots`, agrega `rooms_json` y `access_spec_json` a `properties`, hace opcionales `owner_id`/`time_slot_id` en `bookings` y agrega `visitor_name`, `notes`, `lock_ttl_minutes` y `lock_key`.
  - `V4` (`GPWP-154`): seed idempotente (`INSERT IGNORE`) con 2 propiedades `AVAILABLE` y 4 `time_slots` iniciales para pruebas y demo.
- **Desacoplamiento hexagonal (DIP):**
  - `domain` y `application` no importan JPA ni Jakarta (`HexagonalArchitectureTest` lo valida con ArchUnit).
  - Los adaptadores `MySql*RepositoryAdapter` están marcados con `@Primary` y `@ConditionalOnProperty(name = "spring.datasource.url")`. Cuando existe conexión MySQL (Local/QA/PROD), Spring inyecta MySQL; en tests sin base levantada (`application.properties` excluye DataSource/JPA/Flyway/Mongo), usa los `InMemory*` automáticamente.
- **Borrado lógico (Zero Physical DELETE):**
  - Ningún repositorio expone ni ejecuta `DELETE` físico. `softDelete(...)` asigna `status = DELETED`, `deletedAt = Instant.now()` y `updatedBy = actorId`; todas las consultas activas filtran `deletedAt IS NULL AND status <> 'DELETED'`.

### 3. MongoDB 7.0 (`domain_audit_logs`)
- Cada operación relevante (`PROPERTY_CREATED`, `PROPERTY_UPDATED`, `PROPERTY_PUBLISHED`, `PROPERTY_SOFT_DELETED`, `VISIT_SCHEDULED`, `VISIT_UPDATED`, `VISIT_LOCK_ACQUIRED`, `VISIT_SOFT_DELETED`) genera un documento en `domain_audit_logs`.
- `MongoDomainAuditLogAdapter` (`@Primary` cuando existe `spring.data.mongodb.uri`) cumple el validador estricto `$jsonSchema` (`01-init-schema.js`): `aggregateType` ∈ `["Property", "VisitRequest", "EscrowAccount", "TimeSlot"]`, `status` ∈ `["ACTIVE", "DELETED"]`, timestamps BSON `date` (`occurredAt`, `createdAt`, `updatedAt`, `deletedAt`) e índice TTL de 365 días sobre `occurredAt`.

### 4. Redis 7.2 (`INV-03` — Lock de 10 Minutos)
- Al solicitar reserva sobre un `TimeSlot`, `SchedulingApplicationService.acquireLockAndCreateVisit` invoca `VisitLockPort` → `RedisVisitLockAdapter` → `RedisTimeSlotLockAdapter`.
- Ejecuta `SET lock:timeslot:{spaceId}:{date}:{slot} {tenantId}:{visitId} NX EX 600`.
- Si la llave ya existe, el dominio lanza `INV_03_SLOT_LOCKED` y `GlobalExceptionHandler` responde **HTTP `409 Conflict`**. La liberación usa un script Lua atómico (`COMPARE_AND_DELETE_SCRIPT`) para evitar liberar locks de otro usuario.

---

## Parte C — Preguntas y Respuestas Rápidas para la Defensa

1. **¿Por qué usan MySQL, MongoDB y Redis al mismo tiempo y no solo una base?**
   - **MySQL** garantiza consistencia transaccional y llaves foráneas para propiedades, horarios y visitas (`properties` → `time_slots` / `bookings`).
   - **MongoDB** almacena la bitácora de auditoría orientada a documentos con `metadata` flexible y expiración TTL automática de 365 días.
   - **Redis** resuelve concurrencia en milisegundos con expiración automática a los 10 minutos (`EX 600` + `NX`) sin bloquear filas en MySQL.
2. **¿Cómo aseguran que no se pierden los datos si un usuario "borra" una propiedad o visita?**
   - Aplicamos **soft-delete obligatorio**: ni JPA ni Mongo ejecutan `DELETE` físico. El registro conserva `deleted_at`, `updated_by` y `status = 'DELETED'`, las consultas activas lo excluyen y la API devuelve `410 Gone` si se intenta consultar o modificar después.
3. **¿Por qué crearon `V3` y `V4` en Flyway?**
   - `V3` corrigió brechas detectadas en la auditoría (`GPWP-150`): faltaba la tabla `time_slots` y columnas reales de `Property` y `VisitRequest`. `V4` (`GPWP-154`) siembra datos mínimos reproducibles (`INSERT IGNORE`) para que QA y la demo no arranquen vacíos.
4. **¿Qué pasó con Qdrant?**
   - Tras auditar todo el monorepo, confirmamos `0` referencias en el código Java/TS. Mantenerlo en `depends_on` consumía recursos y bloqueaba el arranque si fallaba su healthcheck, por lo que se retiró de QA/PROD (`GPWP-172` / `S4-DB-06`) dejándolo documentado como trabajo futuro si se implementa RAG.
5. **¿Cómo corren los tests en CI sin levantar MySQL ni MongoDB?**
   - Gracias a la **Arquitectura Hexagonal (DIP)**: los adaptadores reales usan `@ConditionalOnProperty` (`spring.datasource.url` / `spring.data.mongodb.uri`) y `src/test/resources/application.properties` desactiva la autoconfiguración de JDBC/JPA/Flyway/Mongo, dejando que los `InMemory*` validen reglas de negocio, seguridad RBAC y ArchUnit en segundos.
