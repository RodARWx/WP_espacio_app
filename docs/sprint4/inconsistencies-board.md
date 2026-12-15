# Unified Inconsistencies Board — Sprint 4 (Closing Target: Dec 17)

- **Jira Ticket:** [GPWP-155](https://sistemas-uce.atlassian.net/browse/GPWP-155) (`S4-SM-07`)
- **Sprint:** GPWP Sprint 4 - Phase 4 (closing date: **2026-12-17**)
- **Scrum Master:** Jhostin Molina
- **Last Updated:** 2026-12-14
- **Board Status:** Consolidating (**Databases block complete**; Backend, Frontend, BA/UX/QA, and DevOps blocks pending final teammate confirmation)
- **Related DB Defense Guide:** [`docs/sprint4/defense-databases.md`](./defense-databases.md)

---

## 1. Reporting Status Across All 5 Team Members

| Team Member | Role / Domain | Sprint 4 Tickets | Report Status |
|---|---|---|---|
| **Jhostin Molina** | Databases + Scrum Master | `GPWP-149`..`GPWP-155` | Consolidated (6 completed/in PR, `GPWP-155` in progress) |
| **Ioshua Rosero** | Backend | `GPWP-142`..`GPWP-148` | Pending teammate confirmation |
| **Fernando Lincango** | Frontend | `GPWP-156`..`GPWP-162` | Pending teammate confirmation |
| **Sebastian Escuntar (`siescuntar`)** | Business Analysis / UX / QA | `GPWP-163`..`GPWP-169` | Pending teammate confirmation |
| **Rodrigo Sango** | DevOps / Infrastructure | `GPWP-170`..`GPWP-176` | Pending teammate confirmation |

---

## 2. Centralized Inconsistencies Register

### A. Databases — Jhostin Molina (Consolidated)

| ID | Jira Ticket | Detected Inconsistency | Severity | Decision / Corrective Action | Status | Evidence |
|---|---|---|---|---|---|---|
| **INC-DB-01** | `GPWP-149`, `GPWP-151`, `GPWP-152`, `GPWP-153` | `InMemory*` repositories lost properties, time slots, bookings, and audit logs on every container restart. | High | Implemented production MySQL JPA (`properties`, `time_slots`, `bookings`) and MongoDB (`domain_audit_logs`) adapters with `@Primary` + `@ConditionalOnProperty`, keeping `InMemory*` as test-only fallbacks. | **Resolved** | `MySqlPropertyRepositoryAdapter`, `MySqlTimeSlotRepositoryAdapter`, `MySqlVisitRequestRepositoryAdapter`, `MongoDomainAuditLogAdapter` |
| **INC-DB-02** | `GPWP-150` | `V1`/`V2` SQL schema was misaligned with Java domain models: `properties` lacked `rooms_json` and `access_spec_json`, `time_slots` table was missing, and `bookings` had `NOT NULL` constraints on optional fields without lock metadata columns. | High | Created `V3__align_schema_with_domain_models.sql` aligning columns, unique keys, and foreign keys with `Property`, `TimeSlot`, and `VisitRequest`. | **Resolved** | `apps/backend/infrastructure/src/main/resources/db/migration/V3__align_schema_with_domain_models.sql` |
| **INC-DB-03** | `GPWP-154` | Removing in-memory demo records left MySQL empty on Local/QA startup, blocking E2E visit scheduling tests. | Medium | Added idempotent `V4` seed migration (`INSERT IGNORE`) with 2 `AVAILABLE` properties and 4 `AVAILABLE` time slots, plus `U4` rollback. | **Resolved** | `V4__seed_qa_properties_and_timeslots.sql` / `U4__revert_seed_qa_properties_and_timeslots.sql` |
| **INC-DB-04** | `GPWP-154` → `GPWP-172` | `Qdrant` was wired as a mandatory `depends_on` health dependency in `docker-compose.qa.yml` and `docker-compose.prod.yml` with zero code usage, and failed local health checks because `wget` is absent in the image. | Medium | Issued formal recommendation to remove Qdrant from mandatory `depends_on` in QA/PROD (or isolate under `profiles: ["rag"]`). Handed off to DevOps (`GPWP-172`). | **Decision handed off to DevOps** | [`docs/sprint4/S4-DB-06-redis-seed-qdrant-decision.md`](./S4-DB-06-redis-seed-qdrant-decision.md) |
| **INC-DB-05** | `GPWP-116` (PR #37) | `InMemoryTimeSlotRepositoryAdapter.findByPropertyId` iterated over `ConcurrentHashMap` values in non-deterministic order, causing intermittent CI failures. | Medium | Added deterministic ordering by `TimeSlot::date` and `TimeSlot::slot` in memory and ordered queries in MySQL. | **Resolved** | PR #37 (`6e431f0`) + `MySqlTimeSlotRepositoryAdapter` |

---

### B. Backend — Ioshua Rosero (Pending Final Report)

| ID | Jira Ticket | Baseline Inconsistency Identified in Sprint Planning | Severity | Expected Action / Owner | Status | Notes / Evidence |
|---|---|---|---|---|---|---|
| **INC-BE-01** | `GPWP-142` | Potential drift between actual Spring Boot controller endpoints and the OpenAPI contract. | High | Audit live endpoints vs. OpenAPI and document gaps (`Ioshua Rosero`). | **Pending confirmation (Ioshua)** | To be updated upon closing `S4-BE-01` |
| **INC-BE-02** | `GPWP-143`, `GPWP-144` | `catalog` and `scheduling` business rules pending end-to-end verification against live DB persistence. | Medium | Validate and lock down domain/API business rules (`Ioshua Rosero`). | **Pending confirmation (Ioshua)** | To be updated upon closing `S4-BE-02`/`03` |
| **INC-BE-03** | `GPWP-145`, `GPWP-146` | JWT/RBAC security matrix and public QR lookup endpoint pending alignment with `apps/public-qr`. | High | Align RBAC matrix and expose public QR lookup endpoint (`Ioshua Rosero`). | **Pending confirmation (Ioshua)** | To be updated upon closing `S4-BE-04`/`05` |
| **INC-BE-04** | `GPWP-147`, `GPWP-148` | Postman collection (`LOCAL/QA/PROD`) out of sync with Sprint 4 endpoints and formal backend discard list pending. | Medium | Sync Postman environments and publish real architecture/discard doc (`Ioshua Rosero`). | **Pending confirmation (Ioshua)** | To be updated upon closing `S4-BE-06`/`07` |

---

### C. Frontend — Fernando Lincango (Pending Final Report)

| ID | Jira Ticket | Baseline Inconsistency Identified in Sprint Planning | Severity | Expected Action / Owner | Status | Notes / Evidence |
|---|---|---|---|---|---|---|
| **INC-FE-01** | `GPWP-156`, `GPWP-157` | Duplicate/legacy views in `apps/shell` and potential mismatches between HTTP adapters and backend DTOs. | High | Remove legacy views and align HTTP adapters with live backend DTOs (`Fernando Lincango`). | **Pending confirmation (Fernando)** | To be updated upon closing `S4-FE-01`/`02` |
| **INC-FE-02** | `GPWP-158` | `AuthSessionBar` relies on manual JWT pasting instead of the live Keycloak authentication flow. | High | Wire live Keycloak OIDC flow in `AuthSessionBar` (`Fernando Lincango`). | **Pending confirmation (Fernando)** | To be updated upon closing `S4-FE-03` |
| **INC-FE-03** | `GPWP-159`, `GPWP-160` | `shell <-> mf-catalog` Module Federation wiring and `apps/public-qr` (Astro) real API integration pending validation. | High | Validate Module Federation and connect `public-qr` to live API (`Fernando Lincango`). | **Pending confirmation (Fernando)** | To be updated upon closing `S4-FE-04`/`05` |
| **INC-FE-04** | `GPWP-161`, `GPWP-162` | Manual verification of Offline Sync + Zod/RHF and inventory of discarded FE modules pending. | Medium | Verify Offline Sync behavior and document discarded FE modules (`Fernando Lincango`). | **Pending confirmation (Fernando)** | To be updated upon closing `S4-FE-06`/`07` |

---

### D. Business Analysis, UX & QA — Sebastian Escuntar (Pending Final Report)

| ID | Jira Ticket | Baseline Inconsistency Identified in Sprint Planning | Severity | Expected Action / Owner | Status | Notes / Evidence |
|---|---|---|---|---|---|---|
| **INC-BA-01** | `GPWP-163`, `GPWP-164` | Scattered business rule definitions and need for an explicit real scope matrix (in-scope vs. discarded). | Medium | Consolidate Single Source of Truth and Real Scope Matrix (`Sebastian Escuntar`). | **Pending confirmation (Sebastian)** | To be updated upon closing `S4-BA-01`/`02` |
| **INC-UX-01** | `GPWP-165`, `GPWP-166` | Visual consistency gaps between `shell`, `public-qr`, and `@espacio/ui` (Storybook) design tokens. | Low | Audit visual consistency against `@espacio/ui` and unify shared components (`Sebastian Escuntar`). | **Pending confirmation (Sebastian)** | To be updated upon closing `S4-UX-03`/`04` |
| **INC-QA-01** | `GPWP-167`, `GPWP-168` | Blocked authenticated QA smoke tests (`SMK-10`, `SMK-11`, `SMK-12`) and manual browser E2E checks (`SMK-13..15`) pending completion. | High | Execute authenticated smoke tests and record final QA/PROD evidence (`Sebastian Escuntar`). | **Pending confirmation (Sebastian)** | To be updated upon closing `S4-QA-05`/`06` |

---

### E. DevOps & Infrastructure — Rodrigo Sango (Pending Final Report)

| ID | Jira Ticket | Baseline Inconsistency Identified in Sprint Planning | Severity | Expected Action / Owner | Status | Notes / Evidence |
|---|---|---|---|---|---|---|
| **INC-OPS-01** | `GPWP-170`, `GPWP-171` | Environment/URL/port inventory across Local/QA/PROD and `api-gateway` / `keycloak` mismatches in Docker Compose. | High | Publish verified environment inventory and align Compose services (`Rodrigo Sango`). | **Pending confirmation (Rodrigo)** | To be updated upon closing `S4-OPS-01`/`02` |
| **INC-OPS-02** | `GPWP-172`, `GPWP-173` | Ghost services in QA/PROD (`Qdrant` — see `INC-DB-04` — and `Sentry`) and undocumented Cloudflare / HTTPS routing. | Medium | Clean up ghost services in Compose and document Cloudflare/HTTPS routing (`Rodrigo Sango`). | **Pending confirmation (Rodrigo)** | To be updated upon closing `S4-OPS-03`/`04` |
| **INC-OPS-03** | `GPWP-174`, `GPWP-175` | Live MySQL/MongoDB deployment verification in QA and final PROD promotion (`SMK-15`, `SMK-16`) pending. | High | Verify MySQL/Mongo connectivity in QA and promote updated build to PROD (`Rodrigo Sango`). | **Pending confirmation (Rodrigo)** | To be updated upon closing `S4-OPS-05`/`06` |

---

## 3. Consolidation Protocol for the Dec 17 Closing Meeting

1. Each team member reports their actual findings to the Scrum Master (`Jhostin Molina`) as they close their Sprint 4 tickets (`S4-BE`, `S4-FE`, `S4-BA/UX/QA`, `S4-OPS`), specifying:
   - Which inconsistencies were **resolved** (with PR/commit/evidence link).
   - Which items were **formally discarded** from scope (aligned with `GPWP-148`, `GPWP-162`, `GPWP-164`).
   - Any **residual risks or minor open items** to disclose during defense.
2. The Scrum Master updates each row status (`Resolved` / `Discarded` / `Mitigated`) and transitions **[GPWP-155](https://sistemas-uce.atlassian.net/browse/GPWP-155)** to **Finalizada** prior to the **December 17** closing meeting.
