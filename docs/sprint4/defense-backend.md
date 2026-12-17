# Guia de Defensa Tecnica Backend y Arquitectura Real (`GPWP-148`)

- **Jira Ticket:** `GPWP-148` (`[S4-BE-09] Real Architecture and Out-of-Scope Backend Defense`)
- **Owner:** Gabriel Reinoso (`@igabrielrm`)
- **Alineacion cruzada:** `docs/sprint4/scope-consistency-matrix.md` (`GPWP-164`), `docs/sprint4/defense-frontend.md` (`GPWP-162`), `packages/contracts/openapi/espacio-openapi-v2.yaml` (`GPWP-142`) y `packages/contracts/postman/` (`GPWP-147`).

---

## 1. Arquitectura Hexagonal Real Implementada (`apps/backend`)

### 1.1 Modulos Maven reales (4)

| Modulo | Rol hexagonal | Evidencia verificable |
| :--- | :--- | :--- |
| **`domain`** (`espacio-domain`) | Nucleo de negocio: entidades, value objects, invariantes y errores de dominio. Sin dependencias de framework. | `apps/backend/domain/src/main/java/com/espacio/backend/catalog/domain/Property.java`, `RoomDimension.java`, `AccessSpecification.java`, `SpaceFitEvaluation.java`, `DomainInvariantException.java`; `scheduling/domain/TimeSlot.java`, `VisitRequest.java`, `VisitStatus.java`. |
| **`application`** (`espacio-application`) | Casos de uso y puertos (orquestacion). Depende de `domain`; no depende de Spring/JPA/Redis. | `catalog/application/port/in/*UseCase.java`, `catalog/application/port/out/PropertyRepositoryPort.java`; `scheduling/application/port/in/*UseCase.java`; `shared/application/port/out/DomainAuditLogPort.java`; servicios `CatalogApplicationService`, `SchedulingApplicationService`. |
| **`scheduling-lock`** (`espacio-scheduling-lock`) | Capacidad de bloqueo distribuido (INV-03) aislada como modulo de politica/puerto de lock. | `scheduling/lock/TimeSlotLockPort.java`, `RedisTimeSlotLockAdapter.java`, `TimeSlotLockPolicy.java` (`TTL_SECONDS=600`, `TTL_MINUTES=10`), `TimeSlotLockKey.java` (`lock:timeslot:{propertyId}:{date}:{slot}`). |
| **`infrastructure`** (`espacio-backend` / runtime) | Adaptadores de entrada/salida, configuracion Spring, seguridad, persistencia y web. | `infrastructure/adapter/in/web/*Controller.java`, `adapter/out/*RepositoryAdapter.java`, `shared/security/BackendSecurityConfig.java`, `shared/web/GlobalExceptionHandler.java`, `resources/application*.yml`, migraciones Flyway `db/migration/V1__...V3__...`. |

**Flujo de dependencias (DIP):** `infrastructure -> application -> domain` y `infrastructure -> scheduling-lock`. Los controladores y adaptadores dependen de puertos/casos de uso; el dominio no depende de infraestructura. La configuracion Spring (`CatalogUseCaseConfig`, `SchedulingUseCaseConfig`) ensambla beans concretos.

### 1.2 Puertos y adaptadores activos

| Tipo | Puerto / Contrato | Adaptador(es) activo(s) | Evidencia |
| :--- | :--- | :--- | :--- |
| **Entrada (web)** | Casos de uso de catalogo | `PropertyCrudController` (`/api/v1/properties`), `CatalogSpatialController` (`/publish`, `/space-fit`) | `catalog/infrastructure/adapter/in/web/` |
| **Entrada (web)** | Casos de uso de agendamiento | `VisitSchedulingController` (`/api/v1/visits`, `/api/v1/properties/{id}/time-slots`, `/api/v1/time-slots/{id}/visit-requests`) | `scheduling/infrastructure/adapter/in/web/VisitSchedulingController.java` |
| **Salida (persistencia)** | `PropertyRepositoryPort` | `MySqlPropertyRepositoryAdapter` (JPA, `@Primary`, `espacio.persistence.mysql.enabled=true`) + `InMemoryPropertyRepositoryAdapter` (fallback) | `catalog/infrastructure/adapter/out/*PropertyRepositoryAdapter.java` |
| **Salida (persistencia)** | `TimeSlotRepositoryPort`, `VisitRequestRepositoryPort` | `MySqlTimeSlotRepositoryAdapter`, `MySqlVisitRequestRepositoryAdapter` (JPA) + in-memory | `catalog/scheduling infrastructure adapter/out/*MySql*RepositoryAdapter.java` |
| **Salida (lock INV-03)** | `TimeSlotLockPort` / `VisitLockPort` | `RedisTimeSlotLockAdapter` (SET NX EX, TTL 600s) + `RedisVisitLockAdapter` | `scheduling-lock/.../RedisTimeSlotLockAdapter.java`, `infrastructure/.../RedisVisitLockAdapter.java` |
| **Salida (auditoria)** | `DomainAuditLogPort` | `InMemoryMongoAuditRepositoryAdapter` (estado actual en `develop`; migracion Mongo real trackeada en GPWP-153) | `shared/infrastructure/adapter/out/InMemoryMongoAuditRepositoryAdapter.java` |
| **Seguridad** | JWT Resource Server | `BackendSecurityConfig` + `AuthenticatedUserResolver` (JWT `sub`/`user_id` primero) + CORS `CorsConfigurationSource` | `shared/security/BackendSecurityConfig.java`, `AuthenticatedUserResolver.java` |

---

## 2. Capacidades Reales Entregadas en Sprint 4 (evidencia)

| Capacidad | Ticket | Evidencia tecnica (endpoint/codigo) |
| :--- | :--- | :--- |
| **INV-01/INV-02 catalogo y reglas espaciales** | `GPWP-143` | `POST /api/v1/properties` (crear), `PUT /api/v1/properties/{id}` (actualiza `rooms`/`accessSpecification` opcionales), `POST /api/v1/properties/{id}/publish` (INV-01), `POST /api/v1/properties/{id}/space-fit` (INV-02). Reglas en `CatalogApplicationService`/dominio; tests `CatalogDomainRulesTest`. |
| **Agendamiento + lock Redis INV-03 + estado de visita + soft-delete** | `GPWP-144` | `POST /api/v1/properties/{id}/time-slots` (date/slot o start/end), `POST /api/v1/time-slots/{id}/visit-requests` (lock atomico Redis `SET NX EX`, TTL 10 min, conflicto `409 INV_03_SLOT_LOCKED`), `GET/POST/PATCH/DELETE /api/v1/visits/*`. Soft-delete retorna `410` para recursos eliminados (`GlobalExceptionHandler`: `PROPERTY_DELETED`/`VISIT_DELETED` -> `410`). |
| **RBAC unificado + identidad JWT + Swagger/CORS** | `GPWP-145` | Roles canonicos `LANDLORD`,`TENANT`,`ADMIN` (aliases `OWNER`/`VISITOR` normalizados). Identidad: `AuthenticatedUserResolver` prioriza JWT `sub`/`user_id`; fallback headers/body solo sin UUID JWT. Swagger publico solo cuando `espacio.security.swagger-public=true`; en prod se protege con `httpBasic` para ADMIN. CORS configurable por `espacio.security.cors.allowed-origins` (`CORS_ALLOWED_ORIGINS`). |
| **Endpoint publico QR (sin auth)** | `GPWP-146` | `GET /api/v1/public/properties/{code}` (`permitAll` en security; `POST/PUT/DELETE` sobre `/api/v1/public/**` no son publicos). Respuesta publica segura (sin `landlordId`/auditoria). Estados: `200 AVAILABLE`, `404` no encontrado/no publicado, `410` eliminado. Implementado en rama/PR de GPWP-146. |
| **Contratos sincronizados** | `GPWP-142` / `GPWP-147` | OpenAPI `packages/contracts/openapi/espacio-openapi-v2.yaml` y Postman `packages/contracts/postman/*` alineados a endpoints/payloads/errores reales de Sprint 4 (ramas/PRs de contrato). |

**Evidencia de verificacion (backend):** `mvn test` (JDK 21) en verde en entregas de Sprint 4; GPWP-146 local: 50 tests, `BUILD SUCCESS`.

---

## 3. Inventario Explicito de Funcionalidades Fuera de Alcance (Sprint 4)

| Item fuera de alcance | Estado real | Justificacion tecnica (sin romper flujo core) |
| :--- | :--- | :--- |
| **Pasarela de pagos Stripe en vivo (cobro/captura/refund completo)** | Fuera de alcance. Solo receptor `POST /api/v1/webhooks/stripe` permitido por security en `develop`. | El flujo core de Sprint 4 es catalogo -> space-fit -> reserva/lock de visita. Los pagos reales requieren cuentas/secretos, conciliacion e idempotencia financiera; mantener solo webhook stub evita riesgo transaccional y no bloquea reserva ni QR. |
| **Busqueda semantica vectorial con Qdrant** | Fuera de alcance (sin codigo `*Qdrant*` en backend). | El catalogo MVP funciona con consulta/listado estructurado por API. Vector search agrega pipeline de embeddings, sincronizacion y costo operativo; no es prerequisito para INV-01/02/03. |
| **Notificaciones push/email en tiempo real** | Fuera de alcance. | Requiere proveedor externo, plantillas, preferencias y manejo de rebotes. El estado de visita se consulta por API (`GET /api/v1/visits*`) y no depende de notificaciones para consistencia. |
| **Multi-moneda o facturacion electronica** | Fuera de alcance. | El modelo actual usa `monthlyRentCents` (entero, moneda implicita) y no emite comprobantes fiscales. Agregar multi-moneda/facturacion implica reglas fiscales y tributarias por pais; se aplaza para no desviar el MVP. |
| **Migracion Mongo audit log productiva** | Parcial (pendiente de merge/deploy; en `develop` queda adapter in-memory). | La interfaz `DomainAuditLogPort` ya desacopla el destino (DIP); cambiar a Mongo no altera reglas de negocio ni endpoints. |
| **Check-in QR bilateral / pagos-refund automatico completo** | Fuera de alcance en runtime backend actual. | Contratos/diagramas lo contemplan a futuro; Sprint 4 prioriza lock de slot, consistencia de estados y trazabilidad. |

---

## 4. Guia Rapida Q&A para Sustentacion (Backend)

### 4.1 Como se cumple la Arquitectura Hexagonal?
- **Dominio** (`domain`) contiene reglas e invariantes (ej. `SpaceFitEvaluation`, `Property`, `VisitRequest`) sin Spring.
- **Aplicacion** (`application`) define puertos `in/out` y servicios de caso de uso; depende solo del dominio.
- **Infraestructura** (`infrastructure`) implementa adapters web/JPA/Redis/security y configura beans.
- **DIP:** controladores reciben interfaces de caso de uso; servicios reciben puertos de salida (`PropertyRepositoryPort`, `DomainAuditLogPort`, lock ports).

### 4.2 Como se evita doble reserva (INV-03)?
`POST /api/v1/time-slots/{timeSlotId}/visit-requests` adquiere lock Redis con `SET NX EX` (TTL 600s / 10 min) via `TimeSlotLockPort` antes de confirmar la solicitud. Si el slot esta ocupado, el dominio lanza `INV_03_SLOT_LOCKED` y `GlobalExceptionHandler` responde `409 Conflict`.

### 4.3 Como se maneja soft-delete?
Las entidades no se eliminan fisicamente: se marcan `DELETED`/`deletedAt`. Los repositorios/servicios filtran o bloquean acceso; `GlobalExceptionHandler` mapea `PROPERTY_DELETED` y `VISIT_DELETED` a `410 Gone`.

### 4.4 Como funciona RBAC e identidad?
`BackendSecurityConfig` aplica matriz por ruta/metodo con roles canonicos `LANDLORD`, `TENANT`, `ADMIN` (alias `OWNER`/`VISITOR` aceptados por compatibilidad). `AuthenticatedUserResolver` toma identidad del JWT (`sub`/`user_id`) y solo usa headers/body como fallback controlado.

### 4.5 Por que el endpoint QR publico es seguro?
`GET /api/v1/public/properties/{code}` es el unico publico bajo `/api/v1/public/**` (GET). Devuelve DTO publico sin `landlordId` ni auditoria; solo expone propiedades `AVAILABLE` y oculta no publicadas como `404`.

### 4.6 Que evidencia debo mostrar en defensa?
- Codigo: controllers, `BackendSecurityConfig`, `TimeSlotLockPolicy`, `GlobalExceptionHandler`, migraciones Flyway.
- Contratos: OpenAPI/Postman sincronizados (GPWP-142/147).
- Pruebas: `mvn test` en verde (incluye integracion RBAC/CORS y scheduling/QR).
