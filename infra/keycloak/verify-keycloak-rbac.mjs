#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const DEFAULT_BASE_URL = process.env.KEYCLOAK_BASE_URL || "http://localhost:8443";
const REALM = "espacio-qa";
const CLIENT_ID = "espacio-web-qa";

/**
 * Scope-level RBAC policy table matching the espacio-qa realm configuration.
 */
export const ROUTE_POLICIES = [
  { path: "/api/v1/admin/audit", requiredRole: "admin", requiredScope: "espacio:admin" },
  { path: "/api/v1/owner/listings", requiredRole: "owner", requiredScope: "espacio:owner" },
  { path: "/api/v1/catalog/search", requiredRole: "visitor", requiredScope: "espacio:visitor" },
];

const ROLE_SCOPES = {
  admin: "openid profile email espacio:admin",
  owner: "openid profile email espacio:owner",
  visitor: "openid profile email espacio:visitor",
};

/**
 * Reads a required secret from environment variables (never hardcoded).
 * @param {string} name
 * @returns {string}
 */
function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable '${name}'. Copy infra/keycloak/.env.example to .env and export it.`);
  }
  return value;
}

/**
 * Fetches OIDC discovery metadata and validates S256 PKCE support.
 */
export async function fetchDiscovery(baseUrl, fetchFn = fetch) {
  const url = `${baseUrl}/realms/${REALM}/.well-known/openid-configuration`;
  const res = await fetchFn(url);
  if (!res.ok) throw new Error(`OIDC discovery failed: HTTP ${res.status}`);
  const meta = await res.json();
  const supportsS256 = Array.isArray(meta.code_challenge_methods_supported) &&
    meta.code_challenge_methods_supported.includes("S256");
  if (!supportsS256) throw new Error("OIDC discovery does not advertise PKCE S256 support");
  return meta;
}

/**
 * Requests an access token from Keycloak for a QA role user via OIDC token endpoint.
 */
export async function issueRoleToken(tokenEndpoint, username, password, scope, fetchFn = fetch) {
  const body = new URLSearchParams({
    grant_type: "password",
    client_id: CLIENT_ID,
    username,
    password,
    scope,
  });
  const res = await fetchFn(tokenEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Token request failed for ${username}: HTTP ${res.status} - ${errText}`);
  }
  return res.json();
}

/**
 * Verifies a JWT signature using Keycloak's JWKS public keys and returns decoded claims.
 */
export async function verifyJwtWithJwks(token, jwksUri, fetchFn = fetch) {
  const [headerB64, payloadB64, signatureB64] = token.split(".");
  if (!headerB64 || !payloadB64 || !signatureB64) {
    throw new Error("Malformed JWT");
  }
  const header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8"));
  const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));

  const jwksRes = await fetchFn(jwksUri);
  if (!jwksRes.ok) throw new Error(`JWKS fetch failed: HTTP ${jwksRes.status}`);
  const { keys } = await jwksRes.json();
  const jwk = keys.find((k) => k.kid === header.kid && k.use === "sig");
  if (!jwk) throw new Error(`Signing key '${header.kid}' not found in JWKS`);

  const publicKey = crypto.createPublicKey({ key: jwk, format: "jwk" });
  const verifier = crypto.createVerify("RSA-SHA256");
  verifier.update(`${headerB64}.${payloadB64}`);
  const valid = verifier.verify(publicKey, Buffer.from(signatureB64, "base64url"));
  if (!valid) throw new Error("Invalid JWT signature");

  return payload;
}

/**
 * Evaluates whether decoded JWT claims satisfy a route's RBAC role and scope rule.
 */
export function authorizeClaims(claims, policy) {
  const roles = claims.realm_access?.roles || claims.roles || [];
  const scopes = String(claims.scope || "").split(/\s+/).filter(Boolean);
  const hasRole = roles.includes(policy.requiredRole) || roles.includes("admin");
  const hasScope = scopes.includes(policy.requiredScope);
  return { allowed: hasRole && hasScope, roles, scopes };
}

/**
 * Starts an ephemeral RBAC-enforcing HTTP server backed by Keycloak JWKS verification.
 */
function startRbacTestServer(jwksUri) {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      const policy = ROUTE_POLICIES.find((p) => p.path === req.url);
      if (!policy) {
        res.writeHead(404, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({ error: "Not Found" }));
      }
      const auth = req.headers.authorization || "";
      if (!auth.startsWith("Bearer ")) {
        res.writeHead(401, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({ error: "Missing Bearer token" }));
      }
      try {
        const claims = await verifyJwtWithJwks(auth.slice(7), jwksUri);
        const decision = authorizeClaims(claims, policy);
        if (!decision.allowed) {
          res.writeHead(403, { "Content-Type": "application/json" });
          return res.end(
            JSON.stringify({
              error: "Forbidden",
              requiredRole: policy.requiredRole,
              requiredScope: policy.requiredScope,
              actualRoles: decision.roles,
            })
          );
        }
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({ status: "OK", subject: claims.preferred_username, route: policy.path }));
      } catch (err) {
        res.writeHead(401, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({ error: err.message }));
      }
    });
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

async function main() {
  const discovery = await fetchDiscovery(DEFAULT_BASE_URL);
  const users = [
    { role: "admin", username: "qa-admin", password: requireEnv("QA_ADMIN_PASS") },
    { role: "owner", username: "qa-owner", password: requireEnv("QA_OWNER_PASS") },
    { role: "visitor", username: "qa-visitor", password: requireEnv("QA_VISITOR_PASS") },
  ];

  const issued = [];
  for (const u of users) {
    const tokenResp = await issueRoleToken(discovery.token_endpoint, u.username, u.password, ROLE_SCOPES[u.role]);
    const claims = await verifyJwtWithJwks(tokenResp.access_token, discovery.jwks_uri);
    issued.push({
      role: u.role,
      username: u.username,
      tokenType: tokenResp.token_type,
      expiresIn: tokenResp.expires_in,
      scope: claims.scope,
      realmRoles: claims.realm_access?.roles || claims.roles || [],
      jwtSignatureVerified: true,
      accessToken: tokenResp.access_token,
    });
  }

  const { server, baseUrl } = await startRbacTestServer(discovery.jwks_uri);
  const accessTests = [];
  try {
    const testMatrix = [
      { actor: "admin", target: "/api/v1/admin/audit", expected: 200 },
      { actor: "owner", target: "/api/v1/owner/listings", expected: 200 },
      { actor: "visitor", target: "/api/v1/catalog/search", expected: 200 },
      { actor: "visitor", target: "/api/v1/admin/audit", expected: 403 },
      { actor: "owner", target: "/api/v1/admin/audit", expected: 403 },
      { actor: "anonymous", target: "/api/v1/catalog/search", expected: 401 },
    ];

    for (const tc of testMatrix) {
      const actorToken = issued.find((i) => i.role === tc.actor)?.accessToken;
      const headers = actorToken ? { Authorization: `Bearer ${actorToken}` } : {};
      const res = await fetch(`${baseUrl}${tc.target}`, { headers });
      const body = await res.json();
      accessTests.push({
        actor: tc.actor,
        endpoint: tc.target,
        httpStatus: res.status,
        expectedStatus: tc.expected,
        passed: res.status === tc.expected,
        response: body,
      });
    }
  } finally {
    server.close();
  }

  const allPassed = accessTests.every((t) => t.passed);
  const reportLines = [
    "# Keycloak QA Realm (`espacio-qa`) RBAC & OIDC Test Report",
    "",
    `- **Ticket:** [GPWP-91](https://sistemas-uce.atlassian.net/browse/GPWP-91) (\`DEVOPS-21\`, Req #5)`,
    `- **Realm:** \`${REALM}\` | **Client:** \`${CLIENT_ID}\` (Public OIDC Client, PKCE \`S256\`)`,
    `- **Issuer:** \`${discovery.issuer}\``,
    `- **PKCE Methods Supported:** \`${discovery.code_challenge_methods_supported.join(", ")}\``,
    `- **Executed At:** ${new Date().toISOString()}`,
    "",
    "## 1. Tokens Issued per Role (Verified against Live JWKS)",
    "",
    "| Role | Test User | Token Type | Expires In | Granted Scopes | Realm Roles in JWT | Signature Valid |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...issued.map(
      (i) =>
        `| \`${i.role}\` | \`${i.username}\` | ${i.tokenType} | ${i.expiresIn}s | \`${i.scope}\` | \`${i.realmRoles.join(", ")}\` | ${i.jwtSignatureVerified ? "PASS" : "FAIL"} |`
    ),
    "",
    "## 2. Scope-Level & RBAC Access Verification (Authorized vs. Unauthorized)",
    "",
    "| Actor Role | Target Endpoint | Expected HTTP | Actual HTTP | Result | Server Response |",
    "| --- | --- | --- | --- | --- | --- |",
    ...accessTests.map(
      (t) =>
        `| \`${t.actor}\` | \`${t.endpoint}\` | ${t.expectedStatus} | ${t.httpStatus} | ${t.passed ? "PASS" : "FAIL"} | \`${JSON.stringify(t.response)}\` |`
    ),
    "",
    `## 3. Summary`,
    "",
    `- **Tokens issued and cryptographically verified:** ${issued.length}/3 (\`admin\`, \`owner\`, \`visitor\`).`,
    `- **RBAC & denial checks:** ${accessTests.filter((t) => t.passed).length}/${accessTests.length} passed (including \`403 Forbidden\` for unauthorized \`visitor\` and \`owner\` access to \`/api/v1/admin/audit\`, and \`401 Unauthorized\` for unauthenticated access).`,
    "",
  ];

  const reportOut = path.resolve("docs/security/keycloak-qa-rbac-report.md");
  fs.mkdirSync(path.dirname(reportOut), { recursive: true });
  fs.writeFileSync(reportOut, reportLines.join("\n"), "utf8");
  console.log(`Report written to ${reportOut}`);
  console.log(reportLines.join("\n"));
  if (!allPassed) process.exitCode = 1;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
if (isMain) {
  await main();
}
