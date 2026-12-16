import type { GatewayEnvironmentConfig } from "../config/gatewayConfig";
import type { AuthSessionState } from "../stores/useShellStore";

export const AUTH_SESSION_STORAGE_KEY = "ESPACIO_KEYCLOAK_AUTH_SESSION";
export const PKCE_STATE_STORAGE_KEY = "ESPACIO_KEYCLOAK_PKCE_STATE";

export interface ParsedJwtClaims {
  sub?: string;
  preferred_username?: string;
  name?: string;
  email?: string;
  exp?: number;
  roles: string[];
}

export interface PersistedAuthRecord {
  session: AuthSessionState;
  idToken?: string | null;
  exp?: number;
}

interface StoredPkceState {
  codeVerifier: string;
  state: string;
  redirectUri: string;
}

export interface KeycloakTokenResponse {
  access_token: string;
  id_token?: string;
  refresh_token?: string;
  expires_in?: number;
  token_type?: string;
}

export type KeycloakCallbackResult =
  | { status: "none" }
  | {
      status: "authenticated";
      session: AuthSessionState;
      idToken: string | null;
    }
  | {
      status: "error";
      error: string;
    };

function getSessionStorage(): Storage | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.sessionStorage ?? null;
  } catch {
    return null;
  }
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeBase64UrlJson(segment: string): Record<string, unknown> | null {
  try {
    const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
    const padLength = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + "=".repeat(padLength);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const jsonText = new TextDecoder().decode(bytes);
    const parsed: unknown = JSON.parse(jsonText);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

function collectStringRoles(value: unknown, target: Set<string>): void {
  if (!Array.isArray(value)) {
    return;
  }
  for (const item of value) {
    if (typeof item === "string" && item.trim()) {
      target.add(item.trim());
    }
  }
}

/**
 * Decodes claims from an unsigned/signed JWT payload without throwing on non-JWT strings.
 */
export function parseJwtClaims(token: string): ParsedJwtClaims | null {
  const parts = token.trim().split(".");
  if (parts.length !== 3) {
    return null;
  }
  const payload = decodeBase64UrlJson(parts[1]);
  if (!payload) {
    return null;
  }

  const rolesSet = new Set<string>();
  collectStringRoles(payload.roles, rolesSet);
  const realmAccess = payload.realm_access;
  if (realmAccess && typeof realmAccess === "object" && !Array.isArray(realmAccess)) {
    collectStringRoles((realmAccess as Record<string, unknown>).roles, rolesSet);
  }

  return {
    sub: typeof payload.sub === "string" ? payload.sub : undefined,
    preferred_username:
      typeof payload.preferred_username === "string"
        ? payload.preferred_username
        : undefined,
    name: typeof payload.name === "string" ? payload.name : undefined,
    email: typeof payload.email === "string" ? payload.email : undefined,
    exp: typeof payload.exp === "number" ? payload.exp : undefined,
    roles: Array.from(rolesSet),
  };
}

function normalizeRoleName(roles: string[]): string {
  const normalized = roles.map((r) =>
    r.trim().toUpperCase().replace(/^ROLE_/, "")
  );

  for (const preferred of ["ADMIN", "OWNER", "LANDLORD", "VISITOR", "TENANT"]) {
    if (normalized.includes(preferred)) {
      return `ROLE_${preferred}`;
    }
  }

  const first = normalized.find((r) => r.length > 0);
  return first ? `ROLE_${first}` : "ROLE_TENANT";
}

export function isTokenExpired(
  exp?: number,
  nowSeconds: number = Math.floor(Date.now() / 1000)
): boolean {
  return typeof exp === "number" && exp <= nowSeconds;
}

/**
 * Builds a Zustand {@link AuthSessionState} from a Keycloak Bearer JWT (and optional ID token).
 * Rejects expired JWTs so stale credentials cannot be activated.
 */
export function buildSessionFromToken(
  accessToken: string,
  idToken?: string | null
): AuthSessionState {
  const accessClaims = parseJwtClaims(accessToken);
  const idClaims = idToken ? parseJwtClaims(idToken) : null;

  if (accessClaims && isTokenExpired(accessClaims.exp)) {
    throw new Error("Keycloak session token has expired. Please sign in again.");
  }

  const combinedRoles = [
    ...(accessClaims?.roles ?? []),
    ...(idClaims?.roles ?? []),
  ];

  const userId = accessClaims?.sub ?? idClaims?.sub ?? "keycloak-oidc-user";
  const displayName =
    accessClaims?.name ??
    accessClaims?.preferred_username ??
    accessClaims?.email ??
    idClaims?.name ??
    idClaims?.preferred_username ??
    idClaims?.email ??
    "Authenticated User";

  return {
    isAuthenticated: true,
    userId,
    displayName,
    role: normalizeRoleName(combinedRoles),
    accessToken: accessToken.trim(),
    lastAuthError: null,
  };
}

/**
 * Persists an active auth session into sessionStorage so page refreshes preserve the Bearer token.
 */
export function persistAuthSession(
  session: AuthSessionState,
  idToken: string | null = null
): void {
  const storage = getSessionStorage();
  if (!storage || !session.isAuthenticated || !session.accessToken) {
    return;
  }

  const claims = parseJwtClaims(session.accessToken);
  const record: PersistedAuthRecord = {
    session,
    idToken,
    exp: claims?.exp,
  };

  storage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(record));
}

/**
 * Loads a previously persisted auth session from sessionStorage if it has not expired.
 */
export function loadPersistedAuthSession(): PersistedAuthRecord | null {
  const storage = getSessionStorage();
  if (!storage) {
    return null;
  }
  const raw = storage.getItem(AUTH_SESSION_STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as PersistedAuthRecord;
    if (!parsed?.session?.isAuthenticated || !parsed.session.accessToken) {
      storage.removeItem(AUTH_SESSION_STORAGE_KEY);
      return null;
    }

    const claims = parseJwtClaims(parsed.session.accessToken);
    const exp = claims?.exp ?? parsed.exp;
    if (isTokenExpired(exp)) {
      clearPersistedAuthSession();
      return null;
    }

    return parsed;
  } catch {
    storage.removeItem(AUTH_SESSION_STORAGE_KEY);
    return null;
  }
}

/**
 * Removes persisted auth and PKCE state from sessionStorage.
 */
export function clearPersistedAuthSession(): void {
  const storage = getSessionStorage();
  if (!storage) {
    return;
  }
  storage.removeItem(AUTH_SESSION_STORAGE_KEY);
  storage.removeItem(PKCE_STATE_STORAGE_KEY);
}

/**
 * Generates an RFC 7636 S256 PKCE codeVerifier + codeChallenge pair using Web Crypto.
 */
export async function generatePkcePair(): Promise<{
  codeVerifier: string;
  codeChallenge: string;
}> {
  const randomBytes = new Uint8Array(32);
  crypto.getRandomValues(randomBytes);
  const codeVerifier = base64UrlEncode(randomBytes);
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(codeVerifier)
  );
  const codeChallenge = base64UrlEncode(new Uint8Array(digest));
  return { codeVerifier, codeChallenge };
}

function generateOAuthState(): string {
  if (typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const randomBytes = new Uint8Array(16);
  crypto.getRandomValues(randomBytes);
  return base64UrlEncode(randomBytes);
}

/**
 * Builds the Keycloak OIDC Authorization Code + PKCE URL.
 */
export function buildKeycloakAuthorizeUrl(
  config: GatewayEnvironmentConfig,
  redirectUri: string,
  codeChallenge: string,
  state: string
): string {
  const endpoint = `${config.keycloakUrl}/realms/${encodeURIComponent(config.keycloakRealm)}/protocol/openid-connect/auth`;
  const params = new URLSearchParams({
    client_id: config.keycloakClientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid profile email",
    code_challenge_method: "S256",
    code_challenge: codeChallenge,
    state,
  });
  return `${endpoint}?${params.toString()}`;
}

/**
 * Builds the Keycloak OIDC End-Session (logout) URL.
 */
export function buildKeycloakLogoutUrl(
  config: GatewayEnvironmentConfig,
  postLogoutRedirectUri: string,
  idTokenHint?: string | null
): string {
  const endpoint = `${config.keycloakUrl}/realms/${encodeURIComponent(config.keycloakRealm)}/protocol/openid-connect/logout`;
  const params = new URLSearchParams({
    client_id: config.keycloakClientId,
    post_logout_redirect_uri: postLogoutRedirectUri,
  });
  if (idTokenHint) {
    params.set("id_token_hint", idTokenHint);
  }
  return `${endpoint}?${params.toString()}`;
}

/**
 * Exchanges an OIDC authorization code + PKCE verifier at Keycloak's token endpoint.
 */
export async function exchangeAuthorizationCode(
  config: GatewayEnvironmentConfig,
  params: {
    code: string;
    redirectUri: string;
    codeVerifier: string;
  },
  fetchFn: typeof fetch = (input, init) => fetch(input, init)
): Promise<KeycloakTokenResponse> {
  const endpoint = `${config.keycloakUrl}/realms/${encodeURIComponent(config.keycloakRealm)}/protocol/openid-connect/token`;
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: config.keycloakClientId,
    code: params.code,
    redirect_uri: params.redirectUri,
    code_verifier: params.codeVerifier,
  });

  const response = await fetchFn(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: body.toString(),
  });

  if (!response.ok) {
    let detail = `Keycloak token exchange failed with HTTP ${response.status}.`;
    try {
      const errorBody = (await response.json()) as {
        error_description?: string;
        error?: string;
      };
      detail = errorBody.error_description || errorBody.error || detail;
    } catch {
      // Keep default error message when Keycloak response is non-JSON.
    }
    throw new Error(detail);
  }

  const tokenPayload = (await response.json()) as KeycloakTokenResponse;
  if (!tokenPayload.access_token) {
    throw new Error("Keycloak token response did not include access_token.");
  }
  return tokenPayload;
}

/**
 * Initiates a Keycloak Authorization Code + PKCE redirect flow.
 */
export async function startKeycloakLogin(
  config: GatewayEnvironmentConfig,
  redirectUri: string,
  navigateFn?: (url: string) => void
): Promise<string> {
  const { codeVerifier, codeChallenge } = await generatePkcePair();
  const state = generateOAuthState();

  const storage = getSessionStorage();
  if (storage) {
    const pkceState: StoredPkceState = {
      codeVerifier,
      state,
      redirectUri,
    };
    storage.setItem(PKCE_STATE_STORAGE_KEY, JSON.stringify(pkceState));
  }

  const authorizeUrl = buildKeycloakAuthorizeUrl(
    config,
    redirectUri,
    codeChallenge,
    state
  );

  if (navigateFn) {
    navigateFn(authorizeUrl);
  } else if (typeof window !== "undefined") {
    window.location.assign(authorizeUrl);
  }

  return authorizeUrl;
}

/**
 * Completes a Keycloak OIDC callback if `?code=` or `?error=` query parameters are present.
 */
export async function completeKeycloakCallbackIfPresent(
  config: GatewayEnvironmentConfig,
  search: string,
  redirectUri: string,
  fetchFn: typeof fetch = (input, init) => fetch(input, init)
): Promise<KeycloakCallbackResult> {
  const params = new URLSearchParams(search);
  const error = params.get("error");
  const errorDescription = params.get("error_description");
  const code = params.get("code");
  const returnedState = params.get("state");

  const storage = getSessionStorage();

  if (error) {
    storage?.removeItem(PKCE_STATE_STORAGE_KEY);
    return {
      status: "error",
      error: errorDescription || error,
    };
  }

  if (!code) {
    return { status: "none" };
  }

  const rawPkce = storage?.getItem(PKCE_STATE_STORAGE_KEY) ?? null;
  storage?.removeItem(PKCE_STATE_STORAGE_KEY);

  if (!rawPkce) {
    return {
      status: "error",
      error: "Missing PKCE session state. Please restart Keycloak sign-in.",
    };
  }

  let storedPkce: StoredPkceState;
  try {
    storedPkce = JSON.parse(rawPkce) as StoredPkceState;
  } catch {
    return {
      status: "error",
      error: "Corrupted PKCE session state. Please restart Keycloak sign-in.",
    };
  }

  if (!returnedState || storedPkce.state !== returnedState) {
    return {
      status: "error",
      error: "OIDC state mismatch detected. Please sign in again.",
    };
  }

  try {
    const tokens = await exchangeAuthorizationCode(
      config,
      {
        code,
        redirectUri: storedPkce.redirectUri || redirectUri,
        codeVerifier: storedPkce.codeVerifier,
      },
      fetchFn
    );

    const session = buildSessionFromToken(tokens.access_token, tokens.id_token);
    persistAuthSession(session, tokens.id_token ?? null);

    return {
      status: "authenticated",
      session,
      idToken: tokens.id_token ?? null,
    };
  } catch (err) {
    return {
      status: "error",
      error:
        err instanceof Error
          ? err.message
          : "Unable to exchange Keycloak authorization code.",
    };
  }
}
