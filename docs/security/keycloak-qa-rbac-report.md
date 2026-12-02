# Keycloak QA Realm (`espacio-qa`) RBAC & OIDC Test Report

- **Ticket:** [GPWP-91](https://sistemas-uce.atlassian.net/browse/GPWP-91) (`DEVOPS-21`, Req #5)
- **Realm:** `espacio-qa` | **Client:** `espacio-web-qa` (Public OIDC Client, PKCE `S256`)
- **Credentials:** Injected via environment variables (`infra/keycloak/.env.example`; no secrets committed in Git)
- **Issuer:** `http://localhost:8443/realms/espacio-qa`
- **PKCE Methods Supported:** `plain, S256`
- **Executed At:** 2026-12-01T04:42:41.515Z

## 1. Tokens Issued per Role (Verified against Live JWKS)

| Role | Test User | Token Type | Expires In | Granted Scopes | Realm Roles in JWT | Signature Valid |
| --- | --- | --- | --- | --- | --- | --- |
| `admin` | `qa-admin` | Bearer | 900s | `openid profile email espacio:admin` | `admin` | PASS |
| `owner` | `qa-owner` | Bearer | 900s | `openid profile email espacio:owner` | `owner` | PASS |
| `visitor` | `qa-visitor` | Bearer | 900s | `openid profile email espacio:visitor` | `visitor` | PASS |

## 2. Scope-Level & RBAC Access Verification (Authorized vs. Unauthorized)

| Actor Role | Target Endpoint | Expected HTTP | Actual HTTP | Result | Server Response |
| --- | --- | --- | --- | --- | --- |
| `admin` | `/api/v1/admin/audit` | 200 | 200 | PASS | `{"status":"OK","subject":"qa-admin","route":"/api/v1/admin/audit"}` |
| `owner` | `/api/v1/owner/listings` | 200 | 200 | PASS | `{"status":"OK","subject":"qa-owner","route":"/api/v1/owner/listings"}` |
| `visitor` | `/api/v1/catalog/search` | 200 | 200 | PASS | `{"status":"OK","subject":"qa-visitor","route":"/api/v1/catalog/search"}` |
| `visitor` | `/api/v1/admin/audit` | 403 | 403 | PASS | `{"error":"Forbidden","requiredRole":"admin","requiredScope":"espacio:admin","actualRoles":["visitor"]}` |
| `owner` | `/api/v1/admin/audit` | 403 | 403 | PASS | `{"error":"Forbidden","requiredRole":"admin","requiredScope":"espacio:admin","actualRoles":["owner"]}` |
| `anonymous` | `/api/v1/catalog/search` | 401 | 401 | PASS | `{"error":"Missing Bearer token"}` |

## 3. Summary

- **Tokens issued and cryptographically verified:** 3/3 (`admin`, `owner`, `visitor`).
- **RBAC & denial checks:** 6/6 passed (including `403 Forbidden` for unauthorized `visitor` and `owner` access to `/api/v1/admin/audit`, and `401 Unauthorized` for unauthenticated access).
