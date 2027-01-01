# Keycloak IAM Configuration

- **Owner Role:** Backend & DevOps / SRE
- **Tech Stack:** Keycloak OAuth2 / OIDC + PKCE
- **Workspace Dependencies:** None
- **Related Jira Tickets:** `GPWP-16, GPWP-42`

## Responsibility
Versioned realm exports defining public PKCE clients and RBAC roles:

- `espacio-qa-realm.json`: QA realm `espacio-qa`, client `espacio-web-qa` (QA domains + local development origins).
- `espacio-prod-realm.json`: PROD realm `espacio`, client `espacio-web` (PROD HTTPS domains only, no `localhost` origins and no QA test users).

## Runtime Notes (QA/PROD)
- Keycloak runs with production command `start --import-realm` (not `start-dev`).
- QA/PROD compose stacks use a dedicated PostgreSQL service/volume (`keycloak-db`) for realm/user persistence.
- Required env in `/opt/espacio/.env`: `KEYCLOAK_ADMIN_PASSWORD`, `KEYCLOAK_DB_PASSWORD`; optional `KEYCLOAK_HOSTNAME` (defaults `https://auth-qa.espacio.app` / `https://auth.espacio.app`).
- `KC_PROXY_HEADERS=xforwarded` expects Cloudflare/ALB to overwrite `X-Forwarded-*` headers; TLS terminates at the edge while Keycloak listens on internal HTTP :8080.
