# S4-DB-02 — Auditoría de Migraciones SQL (`V1`/`V2`) vs. Modelo de Dominio (`GPWP-150`)

**Fecha:** 2026-12-14  
**Rama:** `feature/GPWP-150-audit-sql-migrations`  
**Alcance:** Comparación de `V1__init_properties_bookings_escrow.sql` y `V2__add_audit_and_soft_delete.sql` contra `Property`, `TimeSlot`, `VisitRequest` y `AuditMetadata`.

---

## 1. Resumen de Discrepancias Encontradas

| Entidad / Tabla | Campo / Elemento | Estado en `V1` + `V2` | Modelo de Dominio Java | Acción en `V3` |
|---|---|---|---|---|
| `Property` ↔ `properties` | `rooms`, `accessSpecification` | No existían columnas en MySQL (solo `spatial_sheet_ref` hacia MongoDB) | `List<RoomDimension>`, `AccessSpecification` | Agregadas columnas `rooms_json JSON NULL` y `access_spec_json JSON NULL` |
| `Property` ↔ `properties` | `propertyId`, `landlordId` | Columnas `space_id`, `owner_id` (`CHAR(36)`) | `UUID propertyId`, `String landlordId` | Mapear vía `@Column(name = ...)` en JPA (`GPWP-151`) |
| `Property` ↔ `properties` | `AuditMetadata.status` | `properties.status` incluye `'DELETED'`, sin columna `record_status` separada | `AuditMetadata.RecordStatus` (`ACTIVE`, `DELETED`) | Derivar de `deleted_at IS NOT NULL` / `status = 'DELETED'` en el adaptador JPA |
| `TimeSlot` ↔ *(faltante)* | Tabla completa | **No existía la tabla `time_slots`** | `TimeSlot(timeSlotId, propertyId, date, slot, status)` | Creada tabla `time_slots` con FK a `properties(space_id)` y `UNIQUE (space_id, slot_date, slot_label)` |
| `VisitRequest` ↔ `bookings` | `owner_id` | `CHAR(36) NOT NULL` | `VisitRequest` no posee `ownerId` | Cambiado a `CHAR(36) NULL` |
| `VisitRequest` ↔ `bookings` | `time_slot_id` | `CHAR(36) NOT NULL` | `VisitRequest.timeSlotId` puede ser `null` | Cambiado a `CHAR(36) NULL` |
| `VisitRequest` ↔ `bookings` | `visitorName`, `notes` | No existían columnas | `visitorName: String`, `notes: String` | Agregadas `visitor_name VARCHAR(160) NOT NULL DEFAULT 'Tenant'` y `notes TEXT NULL` |
| `VisitRequest` ↔ `bookings` | `lockTtlMinutes`, `lockKey` | No existían columnas (solo `lock_expires_at`) | `lockTtlMinutes: int`, `lockKey: String` | Agregadas `lock_ttl_minutes INT NOT NULL DEFAULT 0` y `lock_key VARCHAR(255) NULL` |
| `escrow_accounts` | Tabla completa | Creada en `V1` + `V2` | Sin modelo de dominio Java aún | Se mantiene intacta para no romper `V1`/`V2` ni futuros sprints |

---

## 2. Migración Generada
- **Forward:** `apps/backend/infrastructure/src/main/resources/db/migration/V3__align_schema_with_domain_models.sql`
- **Revert:** `apps/backend/infrastructure/src/main/resources/db/migration/U3__revert_align_schema_with_domain_models.sql`
