# Redis 10-Minute TimeSlot Lock Contract (`GPWP-79` / `BE-19`)

## Key & TTL Schema
- **Key Format:** `lock:timeslot:{spaceId}:{date}:{slot}`
  - Example: `lock:timeslot:550e8400-e29b-41d4-a716-446655440000:2026-12-01:1400-1430`
- **Value:** Opaque holder token (`tenantId:visitRequestId`) — zero plaintext PII.
- **TTL:** Exactly **600 seconds** (10 minutes).
- **Atomic Acquisition Command:**
  ```redis
  SET lock:timeslot:{spaceId}:{date}:{slot} "{holderToken}" NX EX 600
  ```
- **Safe Release:** Compare-and-delete Lua script ensures a caller can only delete a lock it owns.

## Verify Concurrency Test
```bash
mvn -B -f apps/backend/scheduling-lock/pom.xml verify
```
