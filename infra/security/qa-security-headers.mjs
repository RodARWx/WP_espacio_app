/**
 * Mandatory OWASP A05:2021 HTTP security headers for QA services (GPWP-97).
 */
export const QA_SECURITY_HEADERS = Object.freeze({
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Content-Security-Policy":
    "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
});

/**
 * Validates that an explicit CORS origin allowlist contains no wildcard entries.
 * @param {string[]} allowedOrigins
 * @returns {Set<string>}
 */
export function normalizeAllowedOrigins(allowedOrigins) {
  if (!Array.isArray(allowedOrigins) || allowedOrigins.length === 0) {
    throw new Error("allowedOrigins must be a non-empty array of explicit origins");
  }
  const normalized = new Set();
  for (const origin of allowedOrigins) {
    if (typeof origin !== "string" || origin.trim() === "" || origin.includes("*")) {
      throw new Error(`Invalid or wildcard CORS origin rejected: '${origin}'`);
    }
    normalized.add(origin.replace(/\/+$/, ""));
  }
  return normalized;
}

/**
 * Builds strict non-wildcard CORS headers for an incoming request origin.
 * @param {string | null | undefined} requestOrigin
 * @param {string[]} allowedOrigins
 * @returns {Record<string, string>}
 */
export function buildStrictCorsHeaders(requestOrigin, allowedOrigins) {
  const allowlist = normalizeAllowedOrigins(allowedOrigins);
  const headers = { Vary: "Origin" };

  if (!requestOrigin) return headers;
  const candidate = requestOrigin.replace(/\/+$/, "");
  if (!allowlist.has(candidate)) return headers;

  return {
    ...headers,
    "Access-Control-Allow-Origin": candidate,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, X-Requested-With",
  };
}

/**
 * Returns combined QA security headers and strict CORS headers.
 * @param {{ requestOrigin?: string | null, allowedOrigins: string[] }} options
 * @returns {Record<string, string>}
 */
export function buildQaResponseHeaders({ requestOrigin, allowedOrigins }) {
  return {
    ...QA_SECURITY_HEADERS,
    ...buildStrictCorsHeaders(requestOrigin, allowedOrigins),
  };
}

/**
 * Applies QA security headers and strict CORS headers to a Node HTTP response or header map.
 * @param {import("node:http").ServerResponse | Record<string, string>} target
 * @param {{ requestOrigin?: string | null, allowedOrigins: string[] }} options
 */
export function applyQaSecurityHeaders(target, options) {
  const headers = buildQaResponseHeaders(options);
  for (const [name, value] of Object.entries(headers)) {
    if (typeof target.setHeader === "function") {
      target.setHeader(name, value);
    } else {
      target[name] = value;
    }
  }
  return headers;
}
