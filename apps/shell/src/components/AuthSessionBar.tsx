import { useState } from "react";
import { ESPACIO_THEME_TOKENS } from "@espacio/ui";
import { resolveGatewayConfig } from "../config/gatewayConfig";
import { useAuthSession, useShellStore } from "../stores/useShellStore";

/**
 * Authenticated session bar backed by Zustand authSession state and Gateway env config.
 */
export function AuthSessionBar() {
  const [isTokenFormOpen, setIsTokenFormOpen] = useState(false);
  const [tokenDraft, setTokenDraft] = useState("");
  const authSession = useAuthSession();
  const setAuthSession = useShellStore((s) => s.setAuthSession);
  const clearAuthSession = useShellStore((s) => s.clearAuthSession);
  const config = resolveGatewayConfig();

  const handleSaveSession = () => {
    const trimmed = tokenDraft.trim();
    if (!trimmed) {
      return;
    }
    setAuthSession({
      isAuthenticated: true,
      userId: "keycloak-oidc-user",
      displayName: "Authenticated User",
      role: "ROLE_TENANT",
      accessToken: trimmed,
    });
    setTokenDraft("");
    setIsTokenFormOpen(false);
  };

  return (
    <section
      data-testid="auth-session-bar"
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
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.75rem",
        }}
      >
        <div style={{ fontSize: "0.85rem", color: ESPACIO_THEME_TOKENS.text }}>
          <strong>Gateway:</strong>{" "}
          <code>{config.gatewayBaseUrl || "same-origin (/api/v1)"}</code> &bull;{" "}
          <strong>Session:</strong>{" "}
          {authSession.isAuthenticated
            ? `${authSession.displayName ?? "User"} (${authSession.role ?? "OIDC"})`
            : "Guest (Public Catalog)"}
        </div>

        <div style={{ display: "flex", gap: "0.5rem" }}>
          {authSession.isAuthenticated ? (
            <button
              type="button"
              onClick={() => clearAuthSession()}
              style={{
                backgroundColor: "transparent",
                color: ESPACIO_THEME_TOKENS.danger,
                border: `1px solid ${ESPACIO_THEME_TOKENS.danger}`,
                borderRadius: "0.4rem",
                padding: "0.3rem 0.7rem",
                cursor: "pointer",
                fontSize: "0.8rem",
              }}
            >
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsTokenFormOpen((prev) => !prev)}
              style={{
                backgroundColor: ESPACIO_THEME_TOKENS.primary,
                color: ESPACIO_THEME_TOKENS.surface,
                border: "none",
                borderRadius: "0.4rem",
                padding: "0.35rem 0.75rem",
                cursor: "pointer",
                fontSize: "0.8rem",
              }}
            >
              {isTokenFormOpen ? "Cancel" : "Attach Keycloak JWT"}
            </button>
          )}
        </div>
      </div>

      {isTokenFormOpen && !authSession.isAuthenticated && (
        <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.65rem" }}>
          <input
            type="password"
            aria-label="Keycloak Bearer JWT"
            placeholder="Paste Keycloak Bearer JWT for authenticated Gateway requests"
            value={tokenDraft}
            onChange={(e) => setTokenDraft(e.target.value)}
            style={{
              flex: 1,
              padding: "0.35rem 0.6rem",
              borderRadius: "0.4rem",
              border: `1px solid ${ESPACIO_THEME_TOKENS.border}`,
            }}
          />
          <button
            type="button"
            onClick={handleSaveSession}
            style={{
              backgroundColor: ESPACIO_THEME_TOKENS.accent,
              color: ESPACIO_THEME_TOKENS.surface,
              border: "none",
              borderRadius: "0.4rem",
              padding: "0.35rem 0.75rem",
              cursor: "pointer",
              fontSize: "0.8rem",
            }}
          >
            Activate Session
          </button>
        </div>
      )}
    </section>
  );
}
