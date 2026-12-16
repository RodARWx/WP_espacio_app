# Visual Consistency Audit vs. `@espacio/ui` (`GPWP-165`)

**Purpose:** Audit `apps/shell`, `apps/mf-catalog`, and `apps/public-qr` against the Storybook design system in `packages/ui` (`@espacio/ui`) to produce a prioritized checklist for `GPWP-166`.

---

## 1. Root Cause Found in `packages/ui`

- **`packages/ui/src/index.ts`:** Currently exports only `ESPACIO_THEME_TOKENS` (`var(--espacio-primary)`, etc.). It does **not** export the Storybook React components (`Button`, `Input`, `Select`, `Card`, `Badge`, `NavBar`, `Modal`, `Toast`) from `packages/ui/src/components/`.
- **Split Token Files:** `packages/ui/src/tokens/espacio-tokens.css` defines `--espacio-color-primary-500: #2563EB` and `.espacio-button` / `.espacio-card` classes, while `packages/ui/src/tokens.css` / `index.ts` reference `--espacio-primary`.

---

## 2. Scan Summary Across Active Frontend Apps

| App | `@espacio/ui` Usage | Inline `style` / Hardcoded Hex Count | Native `<button>/<input>/<select>` |
| :--- | :--- | :--- | :--- |
| **`apps/shell/src`** | Imports `ESPACIO_THEME_TOKENS` only | `113` matches | `26` native controls |
| **`apps/public-qr/src`** | None (`0` imports) | `41` matches | `0` (uses styled `<a>` CTAs) |
| **`apps/mf-catalog/src`** | None (`0` imports) | `3` matches | `0` |

---

## 3. Prioritized Visual Adjustments Checklist (For `GPWP-166`)

### Priority 1 — High (Blocks Visual Unification on Active Routes)
- [ ] **`packages/ui/src/index.ts`:** Export `Button`, `Input`, `Select`, `Card`, `Badge`, `NavBar`, `Modal`, and `Toast`, and align CSS variable names between `espacio-tokens.css` and `tokens.css`.
- [ ] **`apps/public-qr/src/layouts/BaseLayout.astro`:** Remove the duplicated `:root` palette (`--espacio-primary: #17324d`) and consume official `espacio-tokens.css` (`#2563EB` primary).
- [ ] **`apps/public-qr/src/pages/p/[code].astro`:** Replace inline `style="..."` attributes, hardcoded 404 colors (`#fca5a5`, `#b91c1c`), and inline-styled `<a>` CTAs with `.espacio-card`, `.espacio-badge`, and `.espacio-button` classes.
- [ ] **`apps/shell/src/views/VisitSchedulingView.tsx` (`/visits`):** Replace native `<select>`, `<input>`, `<button>`, and inline `style={{...}}` with `@espacio/ui` `Select`, `Input`, `Button`, `Card`, and `Badge`.
- [ ] **`apps/shell/src/views/PropertyCatalogView.tsx` (`/catalog`):** Align cards, badges, inputs, and action buttons to `@espacio/ui` components and tokens.

### Priority 2 — Medium (Navigation & Shared Shell Chrome)
- [ ] **`apps/mf-catalog/src/CatalogRoutes.tsx`:** Replace inline `border: "1px solid #cbd5e1"` and `backgroundColor: "#ffffff"` with `@espacio/ui` `Card` / tokens.
- [ ] **`apps/shell/src/App.tsx` & `components/` (`AuthSessionBar.tsx`, `NetworkSyncBanner.tsx`, `RemoteErrorBoundary.tsx`):** Replace inline-styled headers, buttons, and status banners with `NavBar`, `Button`, `Badge`, and `Toast`.

### Priority 3 — Low (Secondary Views Cleanup)
- [ ] **`apps/shell/src/views/WorkspaceOverviewView.tsx` & `Phase2FormsView.tsx`:** Clean up remaining inline `style={{...}}` blocks in favor of `@espacio/ui` primitives.
