# Technical Defense Guide — Databases & Polyglot Persistence (Sprint 4)

- **Jira Ticket:** [GPWP-155](https://sistemas-uce.atlassian.net/browse/GPWP-155) (`S4-SM-07`)
- **Related Tickets:** `GPWP-149`, `GPWP-150`, `GPWP-151`, `GPWP-152`, `GPWP-153`, `GPWP-154`
- **Sprint:** GPWP Sprint 4 - Phase 4
- **Owner:** Jhostin Molina (Databases + Scrum Master)
- **Date:** 2026-12-14
- **Related Board:** [`docs/sprint4/inconsistencies-board.md`](./inconsistencies-board.md)

---

## 1. Polyglot Persistence & Hexagonal Boundaries

ESPACIO strictly isolates domain logic and application use cases from storage engines using **Hexagonal Architecture (Ports & Adapters)**:

- **Domain (`espacio-domain`) and Application (`espacio-application`):** zero imports from Spring, JPA, MongoDB, or Redis (automatically enforced by `HexagonalArchitectureTest`).
- **Outbound Ports (`port.out`):** `PropertyRepositoryPort`, `TimeSlotRepositoryPort`, `VisitRequestRepositoryPort`, `DomainAuditLogPort`, and `VisitLockPort`.
- **Infrastructure Adapters (`espacio-infrastructure` / `espacio-scheduling-lock`):** implement the production storage ports while coexisting with `InMemory*` adapters for container-free unit/integration testing.

### Conditional Spring Boot Wiring (`@Primary` + `@ConditionalOnProperty`)

- **MySQL JPA adapters** are registered as `@Primary` only when `spring.datasource.url` is defined.
- **MongoDB adapter** (`MongoDomainAuditLogAdapter`) is registered as `@Primary` only when `spring.data.mongodb.uri` is defined.
- When no live database URL/URI is configured (such as in CI unit tests), Spring falls back to the `InMemory*` adapters implementing the exact same ports, without relaxing assertions.

### Storage Engine Responsibility Matrix

| Engine | Role in ESPACIO | Outbound Port | Adapter / Persistence Model | Physical Store |
|---|---|---|---|---|
| **MySQL 8.4 LTS** (InnoDB) | Transactional catalog, time-slot availability, and visit/booking records | `PropertyRepositoryPort`, `TimeSlotRepositoryPort`, `VisitRequestRepositoryPort` | `MySqlPropertyRepositoryAdapter` (`PropertyJpaEntity`), `MySqlTimeSlotRepositoryAdapter` (`TimeSlotJpaEntity`), `MySqlVisitRequestRepositoryAdapter` (`VisitRequestJpaEntity`) | Database `espacio_db`: tables `properties`, `time_slots`, `bookings`, `escrow_accounts` |
| **MongoDB 7.0** | Immutable domain event audit trail and traceability | `DomainAuditLogPort` | `MongoDomainAuditLogAdapter` (`DomainAuditLogDocument`, `SpringDataDomainAuditLogMongoRepository`) | Database `espacio_docs`: collection `domain_audit_logs` |
| **Redis 7.2** | Ephemeral 10-minute distributed lock preventing concurrent double-booking | `VisitLockPort` → `TimeSlotLockPort` | `RedisVisitLockAdapter` → `RedisTimeSlotLockAdapter` (`StringRedisTemplate`) | Ephemeral key `lock:timeslot:{spaceId}:{date}:{slot}` (TTL 600s) |
| **Qdrant** | *Out of active scope / recommended for removal* (see Section 5) | N/A | N/A (no adapter or dependency in `apps/backend`) | Formal recommendation delivered to DevOps (`GPWP-172`) to remove from mandatory `depends_on` |

---

## 2. Schema Version Control with Flyway (`V1`–`V4` & Rollbacks)

In `application-local.yml` (and Spring Boot configuration):
- `spring.jpa.hibernate.ddl-auto: none` — Hibernate **never** alters tables on startup; it only validates against the versioned schema.
- `spring.jpa.open-in-view: false` — prevents lazy-loading queries outside the service/adapter boundary.
- `spring.flyway.enabled: true` (`baseline-on-migrate: true`, `baseline-version: 0`) — all SQL migrations live in `apps/backend/infrastructure/src/main/resources/db/migration/`.

| Version | File | Purpose | Rollback Script |
|---|---|---|---|
| **V1** | `V1__init_properties_bookings_escrow.sql` | Creates base tables `properties`, `bookings`, and `escrow_accounts` with opaque Keycloak UUIDs (zero plaintext PII) and `chk_properties_rent_positive`. | `U1__revert_properties_bookings_escrow.sql` |
| **V2** | `V2__add_audit_and_soft_delete.sql` | Adds audit columns (`user_id`, `updated_by`), logical soft-delete timestamp (`deleted_at`), `DELETED` lifecycle status, and `(user_id, deleted_at)` indexes across `properties`, `bookings`, and `escrow_accounts`. | `U2__revert_audit_and_soft_delete.sql` |
| **V3** | `V3__align_schema_with_domain_models.sql` | Closes gaps found in the schema audit (`GPWP-150`): adds `rooms_json` and `access_spec_json` (`JSON`) to `properties`; creates missing `time_slots` table with `UNIQUE (space_id, slot_date, slot_label)` and FK to `properties`; aligns `bookings` (`owner_id` and `time_slot_id` nullable, `visitor_name`, `notes`, `lock_ttl_minutes`, `lock_key`). | Not added in Sprint 4 (no downgrade executed on `time_slots`) |
| **V4** | `V4__seed_qa_properties_and_timeslots.sql` | Idempotent `INSERT IGNORE` seed for Local and QA after removing hardcoded in-memory demo records: 2 `AVAILABLE` properties (*La Carolina 120m2*, *Cumbaya 85m2*) and 4 `AVAILABLE` `time_slots`. | `U4__revert_seed_qa_properties_and_timeslots.sql` |

---

## 3. Immutable Audit Trail & Logical Soft-Delete (MySQL + MongoDB)

1. **Physical `DELETE` prohibited:** neither core business entities (`Property`, `VisitRequest`) nor audit records (`DomainAuditLogDocument`) are ever physically deleted.
2. **Logical soft-delete in MySQL:** deletion updates `status = 'DELETED'` and `deleted_at = Instant.now()`. All active queries explicitly exclude deleted records (`deleted_at IS NULL` / `status != DELETED`).
3. **Audit logging in MongoDB (`GPWP-153`):**
   - Every create, update, or soft-delete action calls `DomainAuditLogPort.append(aggregateType, aggregateId, eventType, actorId, metadata)`.
   - `MongoDomainAuditLogAdapter` persists the entry in `domain_audit_logs` with `AuditMetadata` (`userId`, `createdAt`, `updatedAt`, `updatedBy`, `status = ACTIVE`, `deletedAt = null`).
   - When an aggregate is soft-deleted, `softDeleteByAggregate` marks matching audit entries with `status = DELETED` and `deletedAt`, preserving full history without exposing them as active.

---

## 4. Concurrency Control & Double-Booking Prevention with Redis Lock (`INV_03_SLOT_LOCKED`)

The visit scheduling flow (`SchedulingApplicationService` + `RedisVisitLockAdapter` + `MySqlVisitRequestRepositoryAdapter`) executes in this sequence:

1. **Time-slot validation in MySQL:** retrieves the active `TimeSlot` from `time_slots`.
2. **Atomic lock acquisition in Redis:** `RedisTimeSlotLockAdapter.tryAcquire` executes `setIfAbsent` (`SET lock:timeslot:{spaceId}:{date}:{slot} <holderToken> NX EX 600`), enforcing exclusivity for **10 minutes** (`TimeSlotLockPolicy.TTL_SECONDS = 600L`).
3. **Collision rejection:** if a concurrent request targets the same slot while the lock is active, `SET ... NX` returns `false` and the domain throws `DomainInvariantException` (`INV_03_SLOT_LOCKED`), mapped to **HTTP `409 Conflict`**.
4. **Transactional persistence + audit:** once locked, the `VisitRequest` is persisted in MySQL (`bookings`) with `PENDING_PAYMENT`, `lock_ttl_minutes = 10`, `lock_key`, and `lock_expires_at`, and audited in MongoDB (`domain_audit_logs`).
5. **Safe atomic release via Lua:** `RedisTimeSlotLockAdapter.release` runs `COMPARE_AND_DELETE_SCRIPT` (`if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end`), preventing a process from deleting another tenant's lock after TTL expiration.

---

## 5. Formal Decision on Qdrant (`GPWP-154` → `GPWP-172`)

Per the repository audit documented in [`S4-DB-06-redis-seed-qdrant-decision.md`](./S4-DB-06-redis-seed-qdrant-decision.md):
- **Finding:** `apps/backend` and `apps/shell` contain zero Maven/npm dependencies, adapters, or HTTP/gRPC clients connected to Qdrant. Additionally, `espacio-qdrant` reports `(unhealthy)` locally because `qdrant/qdrant:v1.12.1` lacks `wget`, while `docker-compose.qa.yml` and `docker-compose.prod.yml` block `backend` startup via `depends_on: qdrant: condition: service_healthy`.
- **Formal recommendation to DevOps:** remove Qdrant from mandatory `depends_on` in QA and PROD Compose files (or isolate it behind an optional `profiles: ["rag"]`), reducing EC2 memory/CPU overhead and removing an unnecessary startup failure point.

---

## 6. Defense Q&A Cheat-Sheet

1. **Why use three data engines (MySQL, MongoDB, and Redis) instead of a single database?**
   - **MySQL 8.4** enforces ACID transactions, foreign keys, and `UNIQUE` constraints for properties, time slots, and bookings.
   - **MongoDB 7.0** stores flexible-schema domain audit metadata (`Map<String, Object>`) without bloating transactional tables.
   - **Redis 7.2** provides sub-millisecond atomic `SET NX EX` locks with automatic 10-minute TTL expiration, avoiding long-held relational row locks.

2. **How do you guarantee Hibernate will not alter production tables?**
   - `spring.jpa.hibernate.ddl-auto` is set to `none`. Every schema change goes strictly through versioned **Flyway** migrations (`V1`–`V4`) reviewed via Pull Request.

3. **How do CI unit tests pass when MySQL and MongoDB containers are not running?**
   - Production adapters use `@Primary` + `@ConditionalOnProperty` (`spring.datasource.url` and `spring.data.mongodb.uri`). When absent in CI unit test contexts, Spring injects the `InMemory*` adapters implementing the exact same `application.port.out` interfaces (Dependency Inversion Principle).

4. **What happens if two users submit a booking for the same slot at the exact same millisecond?**
   - Redis executes `SET ... NX EX 600` atomically in a single thread: only the first request succeeds; the second receives `nil` and the backend returns `409 Conflict` (`INV_03_SLOT_LOCKED`). MySQL also enforces `UNIQUE (space_id, slot_date, slot_label)` on `time_slots`.

5. **Why store `rooms_json` and `access_spec_json` as `JSON` columns in `properties` instead of separate child tables?**
   - In the domain model, `List<RoomDimension>` and `AccessSpecification` are Value Objects with no independent lifecycle or standalone relational queries outside `Property`. Native MySQL 8.4 `JSON` columns preserve aggregate atomicity and simplify catalog queries.

6. **How is historical data preserved when a property or visit is deleted?**
   - Physical `DELETE` is prohibited in repository contracts and adapters. Records are marked `status = DELETED` and `deleted_at` in MySQL, logged in MongoDB (`domain_audit_logs`), and filtered out of active queries (`deleted_at IS NULL`).

7. **Why was Qdrant recommended for removal from QA/PROD?**
   - Codebase inspection confirmed zero active RAG/embedding integration in `apps/backend`, while Qdrant consumed EC2 resources and acted as a blocking `depends_on` health dependency. Formally handed off in `GPWP-154` for DevOps cleanup (`GPWP-172`).
