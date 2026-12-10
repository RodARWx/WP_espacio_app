/**
 * Semantic Figma token references consumed by Views and ViewModels.
 * Hex values live exclusively in tokens.css; consumers receive CSS variable references only.
 */
export const ESPACIO_THEME_TOKENS = {
  primary: "var(--espacio-primary)",
  accent: "var(--espacio-accent)",
  billing: "var(--espacio-billing)",
  surface: "var(--espacio-surface)",
  background: "var(--espacio-bg)",
  border: "var(--espacio-border)",
  text: "var(--espacio-text)",
  muted: "var(--espacio-muted)",
  danger: "var(--espacio-danger)",
  dangerSurface: "var(--espacio-danger-bg)",
  warning: "var(--espacio-warning)",
  warningSurface: "var(--espacio-warning-bg)",
} as const;

export type EspacioThemeTokens = typeof ESPACIO_THEME_TOKENS;
