export interface GatewayEnvironmentConfig {
  gatewayBaseUrl: string;
  keycloakUrl: string;
  keycloakRealm: string;
  keycloakClientId: string;
}

function trimTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

/**
 * Resolves live API Gateway and Keycloak configuration from Vite build-time env vars
 * for AWS S3 (QA / PROD) and local development.
 */
export function resolveGatewayConfig(
  env: Record<string, string | undefined> = import.meta.env
): GatewayEnvironmentConfig {
  const rawGatewayUrl = env.VITE_API_GATEWAY_URL?.trim() ?? "";

  return {
    gatewayBaseUrl: rawGatewayUrl ? trimTrailingSlash(rawGatewayUrl) : "",
    keycloakUrl: trimTrailingSlash(
      env.VITE_KEYCLOAK_URL?.trim() || "https://auth-qa.espacio.app"
    ),
    keycloakRealm: env.VITE_KEYCLOAK_REALM?.trim() || "espacio-qa",
    keycloakClientId: env.VITE_KEYCLOAK_CLIENT_ID?.trim() || "espacio-web-qa",
  };
}
