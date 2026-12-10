# ESPACIO API Gateway (`GPWP-75` / `BE-14`)

- **Owner Role:** Backend & DevOps / SRE
- **Tech Stack:** Spring Cloud Gateway (Java 21)
- **Workspace Dependencies:** `packages/contracts`
- **Related Jira Tickets:** `GPWP-38, GPWP-42, GPWP-43, GPWP-75`

## Responsibility
Single entry point behind AWS ALB / Nginx. Exposes `/api/v1/**` routes to `catalog`, `scheduling`, and `payment` downstream services, enforcing strict environment-scoped CORS allow-lists (no wildcards), Redis-backed rate limiting, Keycloak JWT relay, correlation ID injection (`X-Correlation-ID`), and OWASP security headers across QA & PROD.

## Routes
- `catalog-service`: `/api/v1/properties/**`, `/api/v1/public/listings/**`, `/api/v1/rag/**`
- `scheduling-service`: `/api/v1/time-slots/**`, `/api/v1/visit-requests/**`
- `payment-service`: `/api/v1/payments/**`, `/api/v1/webhooks/stripe`, `/api/v1/invoices/**`

## CORS Policy (Strict Allow-List)
- **QA (default):** `https://qa.espacio.app`
- **Local (`-Dspring.profiles.active=local`):** `http://localhost:5173`, `capacitor://localhost`, `app://-`
- **PROD (`-Dspring.profiles.active=prod`):** `https://espacio.app`, `https://app.espacio.app`
- **Methods:** `GET`, `POST`, `PUT`, `DELETE`, `OPTIONS`
- **Headers:** `Authorization`, `Content-Type`, `Idempotency-Key`, `X-Correlation-ID`

## Verify
```bash
mvn -B -f apps/api-gateway/pom.xml verify
```
