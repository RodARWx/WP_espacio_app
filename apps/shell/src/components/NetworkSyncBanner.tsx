import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ESPACIO_THEME_TOKENS } from "@espacio/ui";
import {
  useNetworkSyncState,
  useShellFilters,
  useShellStore,
} from "../stores/useShellStore";

/**
 * Demonstrates the 3-tier state architecture in the shell header:
 * - Tier 1 (useState): local details panel toggle
 * - Tier 2 (Zustand): global network sync status & environment filter
 * - Tier 3 (TanStack Query): offlineFirst mutation queued when offline and resumed on reconnect
 */
export function NetworkSyncBanner() {
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const { isOnline, pendingMutationsCount, lastSyncedAt } = useNetworkSyncState();
  const { environmentFilter } = useShellFilters();
  const setEnvironmentFilter = useShellStore((s) => s.setEnvironmentFilter);

  const syncProbeMutation = useMutation({
    mutationKey: ["offline-sync-probe"],
    networkMode: "online",
    mutationFn: async (timestamp: string) => ({ syncedAt: timestamp }),
    onSuccess: () => {
      useShellStore.getState().markSyncedNow();
    },
  });

  return (
    <section
      data-testid="network-sync-banner"
      style={{
        padding: "0.75rem 1rem",
        borderRadius: "0.75rem",
        border: `1px solid ${ESPACIO_THEME_TOKENS.border}`,
        backgroundColor: ESPACIO_THEME_TOKENS.surface,
        marginBottom: "1rem",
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

        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <select
            aria-label="Environment filter"
            value={environmentFilter}
            onChange={(e) =>
              setEnvironmentFilter(e.target.value as "all" | "local" | "qa" | "prod")
            }
            style={{
              padding: "0.3rem 0.5rem",
              borderRadius: "0.4rem",
              border: `1px solid ${ESPACIO_THEME_TOKENS.border}`,
            }}
          >
            <option value="all">All Envs</option>
            <option value="local">LOCAL</option>
            <option value="qa">QA</option>
            <option value="prod">PROD</option>
          </select>

          <button
            type="button"
            onClick={() => syncProbeMutation.mutate(new Date().toISOString())}
            style={{
              backgroundColor: ESPACIO_THEME_TOKENS.primary,
              color: ESPACIO_THEME_TOKENS.surface,
              border: "none",
              borderRadius: "0.4rem",
              padding: "0.35rem 0.7rem",
              cursor: "pointer",
              fontSize: "0.8rem",
            }}
          >
            Queue Sync Check
          </button>

          <button
            type="button"
            onClick={() => setIsDetailsOpen((prev) => !prev)}
            style={{
              backgroundColor: "transparent",
              color: ESPACIO_THEME_TOKENS.primary,
              border: `1px solid ${ESPACIO_THEME_TOKENS.border}`,
              borderRadius: "0.4rem",
              padding: "0.35rem 0.7rem",
              cursor: "pointer",
              fontSize: "0.8rem",
            }}
          >
            {isDetailsOpen ? "Hide State Info" : "State Info"}
          </button>
        </div>
      </div>

      {isDetailsOpen && (
        <div
          style={{
            marginTop: "0.75rem",
            paddingTop: "0.6rem",
            borderTop: `1px solid ${ESPACIO_THEME_TOKENS.border}`,
            fontSize: "0.8rem",
            color: ESPACIO_THEME_TOKENS.muted,
          }}
        >
          Tier 1: <code>useState</code> &bull; Tier 2: <code>Zustand</code> &bull; Tier 3:{" "}
          <code>TanStack Query (offlineFirst + localStorage)</code> &bull; Last Sync:{" "}
          {lastSyncedAt ?? "Not synced yet"}
        </div>
      )}
    </section>
  );
}
