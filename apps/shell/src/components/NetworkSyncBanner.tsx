import { ESPACIO_THEME_TOKENS } from "@espacio/ui";
import { useNetworkSyncState } from "../stores/useShellStore";

/**
 * Displays live connectivity and offline mutation queue status in the shell header.
 */
export function NetworkSyncBanner() {
  const { isOnline, pendingMutationsCount, lastSyncedAt } = useNetworkSyncState();

  return (
    <section
      data-testid="network-sync-banner"
      style={{
        padding: "0.6rem 1rem",
        borderRadius: "0.75rem",
        border: `1px solid ${ESPACIO_THEME_TOKENS.border}`,
        backgroundColor: ESPACIO_THEME_TOKENS.surface,
        marginBottom: "0.85rem",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "0.75rem",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <span
            data-testid="network-status-badge"
            style={{
              fontSize: "0.75rem",
              fontWeight: 700,
              color: ESPACIO_THEME_TOKENS.surface,
              backgroundColor: isOnline
                ? ESPACIO_THEME_TOKENS.accent
                : ESPACIO_THEME_TOKENS.danger,
              padding: "0.2rem 0.6rem",
              borderRadius: "9999px",
            }}
          >
            {isOnline ? "Online" : "Offline (Local Cache Active)"}
          </span>
          <span style={{ fontSize: "0.85rem", color: ESPACIO_THEME_TOKENS.muted }}>
            Pending Sync: <strong>{pendingMutationsCount}</strong>
          </span>
        </div>

        {lastSyncedAt && (
          <span style={{ fontSize: "0.78rem", color: ESPACIO_THEME_TOKENS.muted }}>
            Last Sync: {lastSyncedAt}
          </span>
        )}
      </div>
    </section>
  );
}
