# ESPACIO — Interface Design System

## Direction & Feel
Architectural blueprint meets technical workbench: crisp, high-contrast, scannable dimensional telemetry (`tabular-nums`) for spatial evaluation, verified visits, and escrow trust. Never generic real-estate cards or decorative gradients.

## Color World (Aligned with `apps/public-qr`)
- `--espacio-primary`: `#17324d` (Deep architectural navy — topbar, primary CTAs, headings, active pills)
- `--espacio-primary-hover`: `#21466b`
- `--espacio-accent`: `#20a69a` (Teal green — topbar bottom accent `3px`, active nav item, focus rings, `INV-01` verified & `FITS` badges)
- `--espacio-billing`: `#e67e22` (Amber — escrow/billing alerts, tight clearance `< 12 cm`, pending states)
- `--espacio-danger`: `#dc2626` (`INV-02` access bottleneck, `INV-03` expired/locked)
- `--espacio-bg`: `#f5f7fa` (Canvas)
- `--espacio-surface`: `#ffffff` (Cards, drawers, modals)
- `--espacio-surface-inset`: `#eef2f6` (Inputs, dimensional spec strips)
- `--espacio-ink`: `#1e242b` (Primary text)
- `--espacio-ink-secondary`: `#334155`
- `--espacio-ink-muted`: `#475569`

## Depth, Spacing & Typography
- **Depth strategy:** Subtle layered shadows (`0 0 0 1px rgba(23, 50, 77, 0.08), 0 2px 6px rgba(23, 50, 77, 0.05)`) + `3px solid #20a69a` structural accent on topbars and key containers.
- **Base grid:** `4px` / `8px` multiples (`padding: 16px–24px` cards, `gap: 12px–20px`).
- **Typography:** `Inter`, system-ui fallback; `font-variant-numeric: tabular-nums` mandatory for all dimensions (`m`, `m²`), prices (`USD`), and countdown timers (`MM:SS`).
- **Motion:** `140ms–220ms` with `cubic-bezier(0.23, 1, 0.32, 1)`; `scale(0.97)` on button `:active`.

## Key Component Patterns
- **Topbar (`shell-topbar`):** `64px` height, `#17324d` background, `3px solid #20a69a` bottom border, `E²` mark, module nav + `Dev Auth` role selector.
- **Dimensional Spec Strip (`spec-strip`):** 4-column inset strip (`#eef2f6`, `10px` radius) showing `Área útil`, `Altura máx`, `Puerta`, `Acceso`.
- **Slide-over Evaluator / Inspector Drawer (`drawer-panel`):** `min(600px, 100vw)` right-docked panel with sticky header/footer and scrollable body.
