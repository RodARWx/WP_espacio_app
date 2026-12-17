import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AUTH_SESSION_STORAGE_KEY,
  PKCE_STATE_STORAGE_KEY,
  buildSessionFromToken,
  clearPersistedAuthSession,
  parseJwtClaims,
} from "../src/auth/keycloakOidc";
import { AuthSessionBar } from "../src/components/AuthSessionBar";
import { resolveGatewayConfig } from "../src/config/gatewayConfig";
import { useShellStore } from "../src/stores/useShellStore";

function encodeBase64Url(value: object): string {
  const json = JSON.stringify(value);
  return btoa(json).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function makeTestJwt(payload: Record<string, unknown>): string {
  const header = encodeBase64Url({ alg: "none", typ: "JWT" });
  const body = encodeBase64Url(payload);
  return `${header}.${body}.unsigned-test-sig`;
}

describe("Keycloak OIDC PKCE & AuthSessionBar (GPWP-158)", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/");
    sessionStorage.clear();
    clearPersistedAuthSession();
    useShellStore.getState().clearAuthSession();
  });

  afterEach(() => {
    cleanup();
    window.history.replaceState({}, "", "/");
    sessionStorage.clear();
    clearPersistedAuthSession();
    useShellStore.getState().clearAuthSession();
    vi.restoreAllMocks();
  });

  it("defaults Keycloak configuration to espacio-qa realm and espacio-web-qa client", () => {
    const config = resolveGatewayConfig({});
    expect(config.keycloakUrl).toBe("https://auth-qa.espacio.app");
    expect(config.keycloakRealm).toBe("espacio-qa");
    expect(config.keycloakClientId).toBe("espacio-web-qa");
  });

  it("extracts Keycloak claims (sub, preferred_username, realm_access.roles) and rejects expired tokens", () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const token = makeTestJwt({
      sub: "kc-owner-01",
      preferred_username: "qa-owner",
      name: "QA Owner",
      realm_access: { roles: ["owner"] },
      exp: futureExp,
    });

    const claims = parseJwtClaims(token);
    expect(claims).toMatchObject({
      sub: "kc-owner-01",
      preferred_username: "qa-owner",
      name: "QA Owner",
      roles: ["owner"],
    });

    const session = buildSessionFromToken(token);
    expect(session).toEqual({
      isAuthenticated: true,
      userId: "kc-owner-01",
      displayName: "QA Owner",
      role: "ROLE_OWNER",
      accessToken: token,
      lastAuthError: null,
    });

    const expiredToken = makeTestJwt({
      sub: "kc-expired",
      exp: Math.floor(Date.now() / 1000) - 60,
    });
    expect(() => buildSessionFromToken(expiredToken)).toThrow(/expired/i);
  });

  it("renders only Keycloak OIDC sign-in, completes PKCE callback, persists session across remounts, and redirects on Sign Out", async () => {
    const onNavigate = vi.fn();
    const { unmount } = render(<AuthSessionBar onNavigate={onNavigate} />);

    expect(screen.queryByRole("button", { name: /Paste JWT/i })).toBeNull();
    expect(screen.queryByLabelText("Keycloak Bearer JWT")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Sign In with Keycloak" }));

    await waitFor(() => {
      expect(onNavigate).toHaveBeenCalledTimes(1);
    });

    const authUrl = new URL(onNavigate.mock.calls[0][0] as string);
    expect(authUrl.pathname).toBe("/realms/espacio-qa/protocol/openid-connect/auth");
    expect(authUrl.searchParams.get("client_id")).toBe("espacio-web-qa");
    expect(authUrl.searchParams.get("response_type")).toBe("code");
    expect(authUrl.searchParams.get("code_challenge_method")).toBe("S256");
    expect(authUrl.searchParams.get("code_challenge")).toBeTruthy();

    const state = authUrl.searchParams.get("state")!;
    expect(state).toBeTruthy();
    expect(sessionStorage.getItem(PKCE_STATE_STORAGE_KEY)).toBeTruthy();

    unmount();

    const accessToken = makeTestJwt({
      sub: "kc-admin-01",
      preferred_username: "qa-admin",
      realm_access: { roles: ["admin"] },
      exp: Math.floor(Date.now() / 1000) + 1800,
    });

    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          access_token: accessToken,
          id_token: accessToken,
          token_type: "Bearer",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    window.history.replaceState({}, "", `/?code=auth-code-xyz&state=${encodeURIComponent(state)}`);
    const callbackRender = render(
      <AuthSessionBar onNavigate={onNavigate} fetchFn={fetchMock} />
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(useShellStore.getState().authSession.isAuthenticated).toBe(true);
    });

    const [tokenUrl, tokenInit] = fetchMock.mock.calls[0];
    expect(tokenUrl).toBe("https://auth-qa.espacio.app/realms/espacio-qa/protocol/openid-connect/token");
    expect(tokenInit?.method).toBe("POST");
    expect(String(tokenInit?.body)).toContain("grant_type=authorization_code");
    expect(String(tokenInit?.body)).toContain("code=auth-code-xyz");
    expect(useShellStore.getState().authSession.userId).toBe("kc-admin-01");
    expect(useShellStore.getState().authSession.role).toBe("ROLE_ADMIN");
    expect(window.location.search).toBe("");
    expect(sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeTruthy();

    callbackRender.unmount();
    useShellStore.getState().clearAuthSession();

    render(<AuthSessionBar onNavigate={onNavigate} />);
    await waitFor(() => {
      expect(screen.getByTestId("auth-session-bar").textContent).toContain(
        "qa-admin (ROLE_ADMIN)"
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "Sign Out" }));
    expect(useShellStore.getState().authSession.isAuthenticated).toBe(false);
    expect(sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
    expect(onNavigate).toHaveBeenCalledTimes(2);

    const logoutUrl = new URL(onNavigate.mock.calls[1][0] as string);
    expect(logoutUrl.pathname).toBe("/realms/espacio-qa/protocol/openid-connect/logout");
    expect(logoutUrl.searchParams.get("id_token_hint")).toBe(accessToken);
  });

  it("surfaces OIDC callback state mismatch errors in auth-session-error alert", async () => {
    sessionStorage.setItem(
      PKCE_STATE_STORAGE_KEY,
      JSON.stringify({
        codeVerifier: "verifier-123",
        state: "expected-state",
        redirectUri: "http://localhost:5000/",
      })
    );

    window.history.replaceState({}, "", "/?code=auth-code-xyz&state=wrong-state");
    render(<AuthSessionBar />);

    await waitFor(() => {
      expect(screen.getByTestId("auth-session-error").textContent).toContain(
        "OIDC state mismatch"
      );
    });
    expect(useShellStore.getState().authSession.isAuthenticated).toBe(false);
    expect(window.location.search).toBe("");
  });

  it("renders 401/403 lastAuthError alerts and allows dismissing them", () => {
    useShellStore
      .getState()
      .setAuthError("Authentication required (401). Sign in with Keycloak.");

    render(<AuthSessionBar />);

    const alert = screen.getByTestId("auth-session-error");
    expect(alert.textContent).toContain("Authentication required (401)");

    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByTestId("auth-session-error")).toBeNull();
    expect(useShellStore.getState().authSession.lastAuthError).toBeNull();
  });
});
