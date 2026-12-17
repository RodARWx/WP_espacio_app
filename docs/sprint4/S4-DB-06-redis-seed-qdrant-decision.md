# S4-DB-06 — Validación de Redis Lock, Datos Semilla (Seed) y Decisión sobre Qdrant (`GPWP-154`)

**Fecha:** 2026-12-14  
**Rama:** `feature/GPWP-154-redis-seed-qdrant-decision`  
**Dirigido a:** Rodrigo Sango (`@RodARWx`, DevOps / Arquitectura) y equipo QA (`@IoshuaRosero`, `@fslincango`, `@siescuntar`)

---

## 1. Validación de Redis Lock (`RedisVisitLockAdapter` + MySQL)

- **Implementación verificada:**
  - `SchedulingUseCaseConfig` conecta `StringRedisTemplate` → `RedisTimeSlotLockAdapter` → `RedisVisitLockAdapter` (`VisitLockPort`) → `SchedulingApplicationService`.
  - Llave canónica: `lock:timeslot:{spaceId}:{date}:{slot}` (`TimeSlotLockKey`).
  - Política de bloqueo: `SET ... NX EX 600` (`TimeSlotLockPolicy.TTL_SECONDS = 600L`, `10 minutos`), liberación atómica mediante script Lua `COMPARE_AND_DELETE_SCRIPT` (`GET` + `DEL`).
  - Flujo combinado con MySQL (`GPWP-152`): `SchedulingApplicationService.acquireLockAndCreateVisit` consulta el `TimeSlot` desde MySQL (`time_slots`), adquiere el lock en Redis (`tryAcquire`), y persiste la `VisitRequest` (`PENDING_PAYMENT`, `lock_ttl_minutes = 10`, `lock_key`, `lock_expires_at`) en MySQL (`bookings`) + auditoría en MongoDB (`domain_audit_logs`). Un segundo intento concurrente sobre el mismo slot recibe `INV_03_SLOT_LOCKED` → **HTTP `409 Conflict`**.
- **Evidencia de ejecución en `espacio-redis` (Redis 7.2):**
  - `PING` → `PONG`
  - Primer `SET lock:timeslot:11111111-1111-4111-8111-111111111111:2026-12-20:0900-1000 "tenant-1:visit-1" EX 600 NX` → `OK`
  - Segundo `SET ... NX` (colisión) → `(nil)` (rechazado atómicamente)
  - `TTL` → `600` segundos (limpiado luego con `DEL`)

---

## 2. Datos Semilla (Seed) para Local y QA (`V4`)

Al migrar `PropertyRepositoryPort` y `TimeSlotRepositoryPort` a MySQL, la base de datos arrancaba vacía (el demo anterior vivía solo en `InMemoryPropertyRepositoryAdapter`). Se creó una migración Flyway idempotente:

- **Forward:** `apps/backend/infrastructure/src/main/resources/db/migration/V4__seed_qa_properties_and_timeslots.sql`
- **Revert:** `apps/backend/infrastructure/src/main/resources/db/migration/U4__revert_seed_qa_properties_and_timeslots.sql`
- **Contenido (`INSERT IGNORE`):**
  - 2 propiedades `AVAILABLE` (`11111111-1111-4111-8111-111111111111` — *Local Comercial La Carolina 120m2*; `22222222-2222-4222-8222-222222222222` — *Estudio Creativo Cumbaya 85m2*) con `rooms_json` y `access_spec_json`.
  - 4 `time_slots` `AVAILABLE` asociados (`0900-1000`, `1000-1100`, `1400-1500`, `1500-1600`).
- **Verificación en MySQL 8.4:** Flyway aplicó `V4` limpiamente (`now at version v4`) y el backend respondió `200 UP` en `/actuator/health`.

---

## 3. Decisión Formal sobre Qdrant (Para DevOps / `@RodARWx`)

### Diagnóstico observado en el repositorio
1. **Cero uso en código de aplicación:** Al auditar `apps/backend` y `apps/shell`, no existe ninguna dependencia Maven/npm, adaptador, cliente HTTP/gRPC ni endpoint conectado a `qdrant`. La única mención en `apps/` es conceptual en `apps/backend/README.md`.
2. **Impacto operativo actual en Compose:**
   - `infra/docker/docker-compose.local.yml`, `infra/aws/docker-compose.qa.yml` e `infra/aws/docker-compose.prod.yml` levantan `qdrant/qdrant:v1.12.1`.
   - En `docker-compose.qa.yml` y `docker-compose.prod.yml`, el servicio `backend` tiene `depends_on: qdrant: condition: service_healthy`, bloqueando el arranque del backend si Qdrant falla.
   - En el entorno local, `espacio-qdrant` aparece en estado **`(unhealthy)`** porque su `healthcheck` en `docker-compose.local.yml` usa `wget`, herramienta ausente dentro de la imagen oficial `qdrant/qdrant:v1.12.1`.

### Recomendación / Decisión Formal
- **Para QA y PROD (Sprint 4):** **Desacoplar y retirar Qdrant de los servicios obligatorios (`depends_on`) del backend** en `docker-compose.qa.yml` y `docker-compose.prod.yml` (o moverlo a un perfil opcional `profiles: ["rag"]`), dado que el flujo RAG/embeddings con Qdrant no tiene implementación en `apps/backend` en el alcance actual.
- **Para Local:** Mantenerlo opcional bajo `profiles: ["rag"]` (y si se conserva, corregir su healthcheck a `/dev/tcp/127.0.0.1/6333` como en QA, ya que `wget` no existe en la imagen).
- **Beneficio:** Reduce consumo de RAM/CPU en las instancias EC2 de QA/PROD y elimina un punto único de fallo innecesario en el arranque del backend.
