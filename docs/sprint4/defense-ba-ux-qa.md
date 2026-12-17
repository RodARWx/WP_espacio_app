# BA, UX & QA Sprint 4 Defense Guide (`GPWP-169` / `S4-BA-07`)

- **Jira Ticket:** `GPWP-169`
- **Owner:** Sebastian Escuntar (Business Analyst + UI/UX + QA)
- **Cross-References:** `docs/sprint4/business-rules-source-of-truth.md` (`GPWP-163`), `docs/sprint4/scope-consistency-matrix.md` (`GPWP-164`, PR #65), `docs/sprint4/ui-consistency-audit.md` (`GPWP-165`, PR #66), `GPWP-166` (PR #71).

---

## 1. Functional User Journey (End-to-End)

1. **Public Street-QR Discovery (`/p/?code=...` in `apps/public-qr`):** Prospective tenant scans a street QR code and views verified property dimensions, monthly rate, and highlights from `GET /api/v1/public/properties/{code}` (`200`, `404`, or `503`).
2. **Catalog & Space-Fit Check (`/catalog`, `/space-fit` in `apps/shell` + `mf-catalog`):** User filters active properties and validates whether furniture/equipment fits doors, ceiling height, and usable room area (`INV-02`) before booking.
3. **Keycloak OIDC PKCE Sign-In (`AuthSessionBar`):** User authenticates via Keycloak (`espacio-qa` / `espacio-web-qa`) to obtain a Bearer JWT (`LANDLORD`, `TENANT`, `ADMIN` aligned in PR #67).
4. **Visit Scheduling & Offline-First Sync (`/visits`):** User books a `TimeSlot` (`POST /api/v1/visits` -> `201`). Zod + React Hook Form block invalid payloads on the client; if offline, TanStack Query queues the mutation and syncs automatically on reconnect. Duplicate slot attempts hit the 10-minute Redis lock (`409 Conflict`).

---

## 2. Active Business Rules & Real Scope Summary

- **`INV-01` Publication:** A `Property` transitions from `DRAFT` to `AVAILABLE` only with positive `RoomDimension` and complete `AccessSpecification` (`Property.java`).
- **`INV-02` Space-Fit:** Checks `DOOR_WIDTH`, `DOOR_HEIGHT`, `ROOM_HEIGHT`, and `ROOM_AREA` (`1.3` circulation factor; `< 85%` = `FIT`, `>= 85%` = `TIGHT`, bottleneck = `NO_FIT`).
- **Concurrency & Soft-Delete:** Atomic Redis `TimeSlot` lock (`600s` / `10 min`, `TimeSlotLockPolicy.java`); physical `DELETE` is prohibited (`DELETED` status + `deletedAt`).
- **Real Scope (`GPWP-164`):** Active stack is `api-gateway`, `backend` (`catalog`, `scheduling`, `shared`), `Redis`, `shell`, `mf-catalog`, `public-qr`, `packages/ui`, and `packages/contracts`. `MySQL`/`MongoDB` are transitioning via Sprint 4 PRs; `mf-booking`, `mf-host`, `mf-admin`, `web-ssr`, `wasm-spatial`, `Qdrant`, `RAG`, and `n8n` are out-of-scope placeholders/containers.

---

## 3. UX & QA Findings Summary

- **UI/UX Consistency (`GPWP-165` & `GPWP-166`):** Fixed `packages/ui` exports (`Button`, `Input`, `Select`, `Card`, `Badge`, `Toast` + `espacio-tokens.css`), deduplicated React 18/19 in `shell`, and aligned `apps/shell` (`/catalog`, `/visits`) and `apps/public-qr` (`/p/`) to the `#2563EB` design tokens.
- **Automated Verification:** `apps/shell` (`32/33` local with stale `.env`, `33/33` with `espacio-qa` env) and `apps/public-qr` (`9/9` tests, `astro check` `0` errors) pass.
- **Live QA/PROD Status (`GPWP-167` & `GPWP-168`):** QA S3 static frontend returns `200 OK`, but QA ALB (`:8080/actuator/health`) and PROD ALB (`/actuator/health`) returned `503 Service Temporarily Unavailable` at verification time (`2026-12-17T02:43Z`). Authenticated API smoke tests (`SMK-10..12`: `201`, `409`, `410`) and browser E2E checks (`SMK-13..15`) remain **pending** Rodrigo's QA/PROD deployment (`GPWP-174`, `GPWP-175`) and QA Keycloak test credentials.
