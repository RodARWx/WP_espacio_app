# GPWP-197 — Frontend Manual Debugging Evidence (Sprint 5)

**Date (UTC):** 2026-12-30  
**Author:** Jhostin Molina (`Jahxs`)  
**Ticket:** `GPWP-197` `[S5-DBG-FE] Debugging manual en navegador (PROD), Login Keycloak, Catálogo real y .apk/.exe`  
**Base Commit:** `develop` (`f4e7257`)  

---

## 1. Live Environment Preflight (QA & PROD)

Before executing manual checks, live AWS endpoints were probed directly:

| Endpoint | Check | Result | Impact |
|---|---|---|---|
| PROD ALB (`http://espacio-alb-595386178.us-east-1.elb.amazonaws.com/actuator/health`) | `curl.exe --max-time 6` | **HTTP 503** | Live PROD browser & Keycloak debugging blocked |
| QA ALB (`http://espacio-alb-qa-1139937850.us-east-1.elb.amazonaws.com:8080/actuator/health`) | `curl.exe --max-time 6` | **HTTP 503** | Live QA backend blocked |
| QA S3 Shell (`http://espacio-qa-shell-339712839809.s3-website-us-east-1.amazonaws.com`) | `curl.exe --max-time 6` | **HTTP 404** | Live QA static frontend blocked |

Related DevOps/Backend deployment & auth tickets (`GPWP-181`, `GPWP-182`, `GPWP-184`, `GPWP-185`, `GPWP-186`, `GPWP-194`, `GPWP-195`, `GPWP-196`) remain in **Tareas por hacer** in Jira. Therefore, live PROD authentication and real-DB round-trips are recorded honestly as **BLOCKED (AWS/PROD 503)**, while all local Chrome browser flows, static/offline checks, and `.exe`/`.apk` wrapper artifacts were verified directly.

---

## 2. GPWP-197 Acceptance Checklist Status

| # | Scope (`GPWP-197`) | Status | Real Evidence Observed |
|---|---|---|---|
| **1** | Browser DevTools inspection (Console + Network, clean entry, no prototype views, no CORS) | **PASS (Local Chrome)** / **BLOCKED (Live PROD HTTP 503)** | Inspected live Chrome against built local previews (`shell` `:5000`, `mf-catalog` `:5001`, `public-qr` `:4321`). `mf-catalog/remoteEntry.js` and federated chunks loaded `HTTP 200`. Zero `Space-Fit`/`Workspace` tabs or technical subtitles; `AuthSessionBar` shows `Guest (Public Catalog)`, `Register`, and `Sign In`. Zero CORS blocks or uncaught JS exceptions. |
| **2** | Full E2E flow: Keycloak Sign In → live catalog → property selection → schedule visit → `public-qr` | **BLOCKED (Live PROD/Keycloak HTTP 503)** / **PASS (Local Browser + Zod + Playwright)** | In live Chrome on `/visits`, submitting empty form triggers inline `role="alert"` Zod errors (`Select an existing property`, `Full name must be at least 3 characters`, `Enter a valid email address`, `Enter a valid phone number`) with zero `POST` requests sent. `public-qr` (`/`) renders V4 seed listings (`ESP-11111111`, `ESP-22222222`). Full mocked OIDC PKCE + `409` conflict + `public-qr` CTA flow passes in Playwright E2E (`5/5`). |
| **3** | Page reload (`F5`) session persistence & offline/reconnect queue | **PASS (Local Chrome + Automated)** | `F5` reload on `/catalog` re-hydrates `shell` + `mf-catalog` (`[200]`/`[304]`) cleanly without blank screen or uncaught errors. Mobile emulation (`390x844`) verified zero horizontal overflow on `/catalog`, `/visits`, `/`, and `/p/?code=ESP-11111111`. Offline-to-online sync verified via Vitest (`visitScheduling.offline.test.tsx`) and Playwright (`visit-scheduling.spec.ts`). |
| **4** | Manual verification of `.apk` (Android) and `.exe` (Windows) wrappers pointing to PROD | **PASS (Artifact & Loopback Check)** / **BLOCKED (Live PROD API HTTP 503)** | Confirmed Windows NSIS installer `apps/desktop/release/ESPACIO Setup 0.1.0.exe` (81,910,551 bytes) + `win-unpacked` bundle (`ESPACIO.exe`, `app.asar` containing `espacio-alb-595386178.us-east-1.elb.amazonaws.com`) and Android APK `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk` (4,249,373 bytes, assets embedding `espacio-alb-595386178.us-east-1.elb.amazonaws.com` & `https://auth-qa.espacio.app`). Wrapper automated suite passes `6/6`. |

---

## 3. Chrome DevTools Inspection Details (`shell` `:5000`, `mf-catalog` `:5001`, `public-qr` `:4321`)

### Routes Inspected
- `http://localhost:5000/catalog` (Desktop `1280x800`, reload `F5`, Mobile `390x844`)
- `http://localhost:5000/visits` (Desktop `1280x800`, empty Zod validation submit, Mobile `390x844`)
- `http://localhost:4321/` (Desktop `1280x800`, Mobile `390x844`)
- `http://localhost:4321/p/?code=ESP-11111111` (Mobile `390x844` & `/p/ESP-11111111` Desktop `1280x800`)

### Minor DevTools & UX Findings (Non-blocking)
1. **Catalog filter `<input>` attribute**: Chrome DevTools flagged `A form field element should have an id or name attribute` on the search box in `mf-catalog`.
2. **Missing `favicon.ico`**: Both `shell` (`:5000`) and `public-qr` (`:4321`) log a `404` resource warning for `/favicon.ico`.
3. **Copy punctuation in `public-qr`**: Directory intro shows `"Scan a - ESPACIO property plaque..."` and fallback link shows `"Return - ESPACIO Directory"`.
4. **Standalone `public-qr` detail without API proxy**: Requesting `/api/v1/public/properties/ESP-11111111` against static preview (`:4321`) returns `200 text/html`, causing `/p/?code=ESP-11111111` to display the graceful `HTTP 503 • Backend Unavailable` fallback instead of a seed card.

---

## 4. Wrapper & CI Verification Executed

| Check | Command | Result |
|---|---|---|
| Desktop & Mobile wrapper tests | `node --test apps/desktop/tests/*.test.mjs apps/mobile/tests/*.test.mjs` | **6/6 passed** |
| PROD bundle URL check (APK) | `Select-String -Path "apps/mobile/android/app/src/main/assets/public/assets/*.js" -Pattern "espacio-alb-595386178\|auth-qa\.espacio\.app"` | Confirmed in `bootstrap-8Ps9-LEH.js` |
| PROD bundle URL check (Electron) | `Select-String -Path "apps/desktop/release/win-unpacked/resources/app.asar" -Pattern "espacio-alb-595386178"` | Confirmed (`True`) |
| Workspace build (preview targets) | `pnpm --filter @espacio/mf-catalog build && pnpm --filter shell build && pnpm --filter @espacio/public-qr build` | **0 errors** |

---

## 5. Pending Blockers to Move `GPWP-197` to Done (`Finalizada`)

1. Start AWS Academy Lab and deploy PROD stack + Keycloak HTTPS (`GPWP-184`, `GPWP-186`, `GPWP-194`, `GPWP-196`).
2. Re-run incognito Chrome DevTools check, full Keycloak login/visit flow, and `.exe`/`.apk` live smoke once `http://espacio-alb-595386178.us-east-1.elb.amazonaws.com` returns healthy `200`.
