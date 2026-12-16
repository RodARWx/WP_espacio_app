# Sprint 4 Frontend Verification Evidence — Offline Sync, Zod/RHF & HTTP 409 (`GPWP-161` / `S4-FE-06`)

- **Jira Ticket:** `GPWP-161` (`[S4-FE-06] Manual Verification and Tests for Offline Sync + Zod/RHF`)
- **Related Smoke Matrix Items:** `SMK-13` (Zod + RHF form blocking), `SMK-14` (TanStack Query `offlineFirst` queue + automatic reconnect sync + `409` conflict UI)
- **Scope:** `apps/shell` (`/visits`, `VisitSchedulingView.tsx`, `useVisitSchedulingViewModel.ts`, `visitScheduling.schema.ts`, `HttpVisitSchedulingRepository.ts`)

---

## 1. Automated Verification Matrix

| Test Suite / Check | Target | Verified Behavior | Status |
| :--- | :--- | :--- | :--- |
| `apps/shell/tests/visitScheduling.test.tsx` | Zod + RHF (`SMK-13`) | Rejects empty `propertyId`, past `visitDate`, invalid `visitorName` / `visitorEmail` / `visitorPhone`, and `notes > 300`; blocks `repository.scheduleVisit` (`0` network calls) | PASS |
| `apps/shell/tests/visitScheduling.offline.test.tsx` | Contract Mapping (`GPWP-157`) | Converts `visitDate` + `timeSlot` to UTC ISO-8601 `slotStartAt`/`slotEndAt`, propagates `Authorization` + `Idempotency-Key` + `X-User-Id` | PASS |
| `apps/shell/tests/visitScheduling.offline.test.tsx` | HTTP `409` Conflict UI (`GPWP-161`) | Renders dedicated `data-testid="visit-scheduling-conflict"` banner mentioning the 10-minute Redis lock, preserves user inputs on error, and succeeds after selecting another slot | PASS |
| `apps/shell/tests/visitScheduling.offline.test.tsx` | Offline Queue → Online Sync (`SMK-14`) | Pauses mutation on `offline` (`Queued offline — will sync automatically when reconnected`), resumes automatically on `online` (`resumePausedMutations()`), and handles both `201 Created` and `409 Conflict` | PASS |

### Command Output Reference

```bash
pnpm --filter shell run lint
pnpm --filter shell run typecheck
pnpm --filter shell run test
```

Observed result: `Test Files 9 passed (9)`, `Tests 38 passed (38)` across `apps/shell` (`visitScheduling.test.tsx`: 4/4, `visitScheduling.offline.test.tsx`: 8/8, `moduleFederation.test.tsx`: 3/3, plus 6 remaining suites in `jsdom` with `@tanstack/react-query`, `react-hook-form`, `zod`, and `zustand`).

---

## 2. Manual Browser Verification Runbook (DevTools Offline/Online + Live QA)

Use this procedure against Local (`http://localhost:5000/visits`) or QA S3 once PR #62 (`GPWP-157`), PR #63 (`GPWP-158`), and PR #67 (`GPWP-145`) are deployed:

### Check A — Zod + React Hook Form Validation (`SMK-13`)
1. Open `/visits` with Chrome/Edge DevTools **Network** tab open (`Preserve log` checked).
2. Leave `Property` unselected, enter a past `Visit date`, short name (`ab`), invalid email (`bad`), and invalid phone (`123`).
3. Click **Schedule visit**.
4. **Expected:** Field-level `role="alert"` messages appear under each invalid control and **zero** `POST /api/v1/visits` requests leave the browser.

### Check B — Offline Queue & Automatic Reconnect Sync (`SMK-14`)
1. Authenticate in `AuthSessionBar` (or ensure a valid Bearer JWT is active in `sessionStorage`).
2. Fill `/visits` with a valid property, future date, time slot, name, email, and phone.
3. In DevTools **Network**, switch throttling from `No throttling` to **Offline**.
4. Verify the status badge switches to `Queued offline — will sync automatically when reconnected` (`NetworkSyncBanner` + `VisitSchedulingView`).
5. Click **Schedule visit**.
   - **Expected:** Banner `Queued offline — will sync automatically when reconnected` (`visit-scheduling-queued`) appears and the paused mutation is persisted in `localStorage` (`ESPACIO_TANSTACK_QUERY_CACHE`).
6. Switch DevTools **Network** back to **No throttling** (`online` event).
   - **Expected:** `setupOfflineSyncBridge` triggers `queryClient.resumePausedMutations()`, dispatches `POST /api/v1/visits` automatically, clears pending count, and renders `Visit scheduled` (`201 Created`).

### Check C — HTTP `409 Conflict` UX & Input Preservation
1. Submit a slot where the backend returns `409 Conflict` (`INV_03_SLOT_LOCKED`).
2. **Expected:**
   - Dedicated alert `Time slot conflict (HTTP 409 — 10-minute Redis lock)` (`visit-scheduling-conflict`) is displayed.
   - Visitor inputs (`Full name`, `Email`, `Phone`, `Property`, `Visit date`) remain populated so the user only picks another `Time slot` and clicks **Schedule visit** again.

---

## 3. Documented FE↔BE Architectural Note (Out-of-Scope Alignment)

- **`HttpVisitSchedulingRepository` endpoint:** Currently calls `POST /api/v1/visits` (`VisitSchedulingController#create` → `SchedulingApplicationService#scheduleVisit`).
- **Redis 10-minute lock endpoint on backend:** `SchedulingApplicationService#acquireLockAndCreateVisit` (which emits HTTP `409 INV_03_SLOT_LOCKED`) is exposed on `POST /api/v1/time-slots/{timeSlotId}/visit-requests` (`VisitSchedulingController#createVisitRequest`).
- **Status (`GPWP-161` decision):** `/visits` intentionally remains on `POST /api/v1/visits` for Sprint 4 (`GPWP-118` / `GPWP-157`), with `409 Conflict` mapping and UX verified in `HttpVisitSchedulingRepository` and `VisitSchedulingView`. Migrating `/visits` to two-step `TimeSlot` lookup + locking is tracked for Sprint 5 in `docs/sprint4/defense-frontend.md` (`GPWP-162`).
