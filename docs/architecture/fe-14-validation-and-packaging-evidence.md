# FE-14: Client-Side Validation, ESLint & Cross-Platform QA Packaging Evidence

- **Jira Ticket:** [GPWP-101](https://sistemas-uce.atlassian.net/browse/GPWP-101) (`FE-14`)
- **Date:** 2026-12-02
- **Target Environment:** QA (`https://qa-api.espacio.app`)

---

## 1. Client-Side Validation (Zod + React Hook Form)

- **Schemas (`apps/shell/src/schemas/phase2Forms.ts`):**
  - `spaceFitEvaluatorSchema` (`INV-02`): validates `widthMeters`, `lengthMeters`, and `heightMeters` with finite positive bounds.
  - `visitBookingSchema` (`INV-03`): validates `propertyCode` (`^[A-Za-z0-9-]{3,32}$`), `visitorName`, `visitorEmail`, and `preferredSlot`.
- **Integration (`apps/shell/src/views/Phase2FormsView.tsx`):**
  - Uses `useForm` + `zodResolver`, `register(...)`, and `handleSubmit(...)` (automatic `preventDefault`) with accessible inline error alerts (`role="alert"`).
- **Automated Tests (`pnpm --filter shell test`):**
  - `tests/useWorkspaceViewModel.test.tsx`: 2/2 passed.
  - `tests/phase2Forms.test.tsx`: 2/2 passed (blocks invalid submissions & accepts valid submissions).
  - **Total:** **4/4 tests passed**.

---

## 2. ESLint Verification

- **Config:** `apps/shell/eslint.config.js` (ESLint 9 flat config + `typescript-eslint` + `eslint-plugin-react-hooks` + `eslint-plugin-react-refresh`).
- **Command:** `pnpm --filter shell lint` (`eslint .`)
- **Result:** **0 errors, 0 warnings**.

---

## 3. Production Bundle & Cross-Platform QA Packaging

1. **Web Bundle (`pnpm --filter shell build`):**
   - `tsc --noEmit && vite build` passed (`apps/shell/dist/` generated).
2. **Android Wrapper (`apps/mobile` — Capacitor 6):**
   - `capacitor.config.ts` configured with `appId: "ec.edu.uce.espacio.qa"`, `appName: "ESPACIO QA"`, `webDir: "../shell/dist"`, and `allowNavigation: ["qa.espacio.app", "qa-api.espacio.app"]`.
   - Executed `npx cap add android && npx cap sync android` — native Android Gradle project generated and synced with `apps/shell/dist`.
   - Executed `.\gradlew.bat assembleDebug` in `apps/mobile/android` (Android SDK 34, OpenJDK 17.0.20.1).
   - **Output:** `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk` (`4,001,480` bytes, `BUILD SUCCESSFUL`).
3. **Desktop Wrapper (`apps/desktop` — Electron 33):**
   - `electron/main.cjs` loads `dist/index.html` with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, targeting `ESPACIO_API_BASE_URL` (`https://qa-api.espacio.app`).
   - Executed `pnpm --filter @espacio/desktop build:exe` (`node scripts/copy-dist.mjs && electron-builder --win dir --x64`).
   - **Output:** `apps/desktop/release/win-unpacked/ESPACIO-QA.exe` (`188,784,128` bytes, exit code `0`).
