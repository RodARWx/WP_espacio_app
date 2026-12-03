# ESPACIO Core Backend API (`GPWP-78` / `BE-13`)

- **Owner Role:** Backend
- **Tech Stack:** Java 21 LTS + Spring Boot 3.4.3 (Hexagonal Architecture + DDD / Ports & Adapters)
- **Workspace Dependencies:** `packages/contracts`
- **Related Jira Tickets:** `GPWP-8, GPWP-13..18, GPWP-39, GPWP-40, GPWP-44..48, GPWP-78`

## Responsibility
Core domain services across 4 Bounded Contexts (`identity`, `catalog`, `scheduling`, `billing`) with Pure Java domain core (`INV-01`–`INV-05`), MySQL 8.4 + Transactional Outbox, MongoDB Spatial Sheets, Redis Locks/Tokens, Qdrant/pgvector RAG, Stripe ACL, WebSockets/STOMP, GraphQL read facade, and read-only Runtime MCP server.

## Reactor Modules
- `domain` (`espacio-domain`): Pure Java 21 domain entities, value objects, and invariants (`INV-01`, `INV-02`) with zero Spring/JPA imports.
- `application` (`espacio-application`): Inbound use-case ports, outbound driven ports, and `CatalogApplicationService`.
- `infrastructure` (`espacio-infrastructure`): Spring Boot 3 REST controllers, outbound repository adapters, OpenAPI Bearer JWT config, RFC 7807 `ProblemDetail` handler, and ArchUnit hexagonal guardrails.

## Build & Verify
```bash
mvn -B -f apps/backend/pom.xml verify
```

## SOLID Compliance
- **SRP:** `Property` enforces publication invariants (`INV-01`), `SpaceFitEvaluation` computes clearance bottlenecks (`INV-02`), and `CatalogSpatialController` handles HTTP transport only.
- **OCP:** New persistence engines (MySQL/MongoDB) extend behavior by implementing `PropertyRepositoryPort` without modifying `CatalogApplicationService`.
- **LSP:** Any `PropertyRepositoryPort` implementation (`InMemoryPropertyRepositoryAdapter`, test fakes, future JPA adapter) honors identical lookup/save postconditions.
- **ISP:** Inbound ports are segregated by capability (`PublishPropertyUseCase` vs. `EvaluateSpaceFitUseCase`) so callers depend only on required operations.
- **DIP:** `CatalogApplicationService` and `CatalogSpatialController` depend exclusively on port interfaces; concrete adapters are wired at the outer configuration boundary.
