import type { WorkspaceRepository } from "../ports/WorkspaceRepository";
import { useWorkspaceViewModel } from "../viewmodels/useWorkspaceViewModel";

interface WorkspaceOverviewViewProps {
  repository: WorkspaceRepository;
}

/**
 * Pure MVVM View rendering workspace summary state using @espacio/ui tokens only.
 */
export function WorkspaceOverviewView({ repository }: WorkspaceOverviewViewProps) {
  const { status, data, error, tokens, reload } = useWorkspaceViewModel(repository);

  if (status === "loading") {
    return (
      <section
        aria-busy="true"
        style={{
          padding: "1rem 1.25rem",
          borderRadius: "0.75rem",
          border: `1px solid ${tokens.border}`,
          backgroundColor: tokens.surface,
          color: tokens.muted,
          marginBottom: "1.25rem",
        }}
      >
        Loading workspace telemetry...
      </section>
    );
  }

  if (status === "error" || !data) {
    return (
      <section
        role="alert"
        style={{
          padding: "1rem 1.25rem",
          borderRadius: "0.75rem",
          border: `1px solid ${tokens.danger}`,
          backgroundColor: tokens.dangerSurface,
          color: tokens.danger,
          marginBottom: "1.25rem",
        }}
      >
        <strong>Workspace status unavailable:</strong> {error ?? "Unknown error"}
        <div style={{ marginTop: "0.75rem" }}>
          <button
            type="button"
            onClick={() => void reload()}
            style={{
              backgroundColor: tokens.primary,
              color: tokens.surface,
              border: "none",
              borderRadius: "0.5rem",
              padding: "0.45rem 0.9rem",
              cursor: "pointer",
            }}
          >
            Retry
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      data-testid="workspace-overview"
      style={{
        padding: "1rem 1.25rem",
        borderRadius: "0.75rem",
        border: `1px solid ${tokens.border}`,
        backgroundColor: tokens.surface,
        color: tokens.text,
        marginBottom: "1.25rem",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "1rem",
      }}
    >
      <div>
        <span style={{ fontSize: "0.75rem", fontWeight: 700, color: tokens.accent }}>
          ENVIRONMENT: {data.environment.toUpperCase()}
        </span>
        <div style={{ fontWeight: 600, color: tokens.primary }}>
          Active Listings: {data.activeListings} &bull; Verified Spaces: {data.verifiedSpaces}
        </div>
      </div>
      <span
        style={{
          fontSize: "0.75rem",
          fontWeight: 700,
          color: tokens.surface,
          backgroundColor: data.gatewayHealthy ? tokens.accent : tokens.billing,
          padding: "0.25rem 0.65rem",
          borderRadius: "9999px",
        }}
      >
        {data.gatewayHealthy ? "Gateway Healthy" : "Gateway Degraded"}
      </span>
    </section>
  );
}
