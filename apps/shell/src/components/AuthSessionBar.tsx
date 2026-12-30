import { useEffect, useMemo, useState } from "react";
import { ESPACIO_THEME_TOKENS } from "@espacio/ui";
import {
  buildKeycloakLogoutUrl,
  clearPersistedAuthSession,
  completeKeycloakCallbackIfPresent,
  loadPersistedAuthSession,
  startKeycloakLogin,
} from "../auth/keycloakOidc";
import { resolveGatewayConfig } from "../config/gatewayConfig";
import { useAuthSession, useShellStore } from "../stores/useShellStore";

export interface AuthSessionBarProps {
  /** Optional navigation callback used for Keycloak redirects (injectable for tests). */
  onNavigate?: (url: string) => void;
  /** Optional fetch implementation for OIDC token exchange (injectable for tests). */
  fetchFn?: typeof fetch;
}

function getRedirectUri(): string {
  if (typeof window === "undefined") {
    return "http://localhost:5000/";
  }
  return `${window.location.origin}${window.location.pathname}`;
}

function stripOAuthQueryParams(): void {
  if (typeof window === "undefined" || !window.history?.replaceState) {
    return;
  }
  const cleanUrl = `${window.location.origin}${window.location.pathname}${window.location.hash}`;
  window.history.replaceState({}, document.title, cleanUrl);
}

/**
 * Authenticated session bar backed by Zustand authSession state, sessionStorage persistence,
 * and Keycloak OIDC Authorization Code + PKCE.
 */
export function AuthSessionBar({ onNavigate, fetchFn }: AuthSessionBarProps = {}) {
  const [isProcessingOidc, setIsProcessingOidc] = useState(false);
  const [idTokenHint, setIdTokenHint] = useState<string | null>(null);

  const authSession = useAuthSession();
  const setAuthSession = useShellStore((s) => s.setAuthSession);
  const setAuthError = useShellStore((s) => s.setAuthError);
  const clearAuthSession = useShellStore((s) => s.clearAuthSession);
  const config = useMemo(() => resolveGatewayConfig(), []);

  useEffect(() => {
    let active = true;

    const persisted = loadPersistedAuthSession();
    if (persisted && !useShellStore.getState().authSession.isAuthenticated) {
      setAuthSession(persisted.session);
      setIdTokenHint(persisted.idToken ?? null);
    }

    if (typeof window !== "undefined" && window.location.search) {
      const search = window.location.search;
      const params = new URLSearchParams(search);
      if (params.has("code") || params.has("error")) {
        setIsProcessingOidc(true);
        void completeKeycloakCallbackIfPresent(
          config,
          search,
          getRedirectUri(),
          fetchFn
        )
          .then((result) => {
            if (!active) {
              return;
            }
            if (result.status === "authenticated") {
              setAuthSession(result.session);
              setIdTokenHint(result.idToken);
              stripOAuthQueryParams();
            } else if (result.status === "error") {
              setAuthError(result.error);
              stripOAuthQueryParams();
            }
          })
          .finally(() => {
            if (active) {
              setIsProcessingOidc(false);
            }
          });
      }
    }

    return () => {
      active = false;
    };
  }, [config, fetchFn, setAuthError, setAuthSession]);

  const handleKeycloakSignIn = async () => {
    setIsProcessingOidc(true);
    setAuthError(null);
    try {
      await startKeycloakLogin(config, getRedirectUri(), onNavigate);
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? error.message
          : "Unable to initiate Keycloak PKCE login."
      );
    } finally {
      setIsProcessingOidc(false);
    }
  };

  const handleSignOut = () => {
    const currentIdToken = idTokenHint;
    clearPersistedAuthSession();
    clearAuthSession();
    setIdTokenHint(null);

    const logoutUrl = buildKeycloakLogoutUrl(
      config,
      getRedirectUri(),
      currentIdToken
    );
    if (onNavigate) {
      onNavigate(logoutUrl);
    } else if (
      typeof window !== "undefined" &&
      typeof navigator !== "undefined" &&
      !/jsdom/i.test(navigator.userAgent)
    ) {
      window.location.assign(logoutUrl);
    }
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
          <strong>Session:</strong>{" "}
          {authSession.isAuthenticated
            ? `${authSession.displayName ?? "User"} (${authSession.role ?? "OIDC"})`
            : "Guest (Public Catalog)"}
        </div>

        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          {authSession.isAuthenticated ? (
            <button
              type="button"
              onClick={handleSignOut}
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
            <>
              <button
                type="button"
                disabled={isProcessingOidc}
                onClick={() => void handleKeycloakSignIn()}
                style={{
                  backgroundColor: "transparent",
                  color: ESPACIO_THEME_TOKENS.primary,
                  border: `1px solid ${ESPACIO_THEME_TOKENS.primary}`,
                  borderRadius: "0.4rem",
                  padding: "0.35rem 0.75rem",
                  cursor: isProcessingOidc ? "wait" : "pointer",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                }}
              >
                Register
              </button>
              <button
                type="button"
                disabled={isProcessingOidc}
                onClick={() => void handleKeycloakSignIn()}
                style={{
                  backgroundColor: ESPACIO_THEME_TOKENS.primary,
                  color: ESPACIO_THEME_TOKENS.surface,
                  border: "none",
                  borderRadius: "0.4rem",
                  padding: "0.35rem 0.75rem",
                  cursor: isProcessingOidc ? "wait" : "pointer",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                }}
              >
                {isProcessingOidc ? "Connecting..." : "Sign In"}
              </button>
            </>
          )}
        </div>
      </div>

      {authSession.lastAuthError && (
        <div
          role="alert"
          data-testid="auth-session-error"
          style={{
            marginTop: "0.65rem",
            padding: "0.5rem 0.75rem",
            borderRadius: "0.45rem",
            border: `1px solid ${ESPACIO_THEME_TOKENS.danger}`,
            backgroundColor: ESPACIO_THEME_TOKENS.dangerSurface,
            color: ESPACIO_THEME_TOKENS.danger,
            fontSize: "0.82rem",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "0.5rem",
          }}
        >
          <span>{authSession.lastAuthError}</span>
          <button
            type="button"
            onClick={() => setAuthError(null)}
            style={{
              backgroundColor: "transparent",
              color: ESPACIO_THEME_TOKENS.danger,
              border: `1px solid ${ESPACIO_THEME_TOKENS.danger}`,
              borderRadius: "0.35rem",
              padding: "0.15rem 0.45rem",
              cursor: "pointer",
              fontSize: "0.75rem",
            }}
          >
            Dismiss
          </button>
        </div>
      )}
    </section>
  );
}
