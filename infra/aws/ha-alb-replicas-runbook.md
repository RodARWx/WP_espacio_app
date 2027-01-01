# High Availability, Replicas, Sentry & Site24x7 Runbook (GPWP-185 / S5-OPS-02)

- **Jira Ticket:** [GPWP-185](https://sistemas-uce.atlassian.net/browse/GPWP-185)
- **Requirements:** Req #16 (Monitoring & Alerting) and Req #17 (High Availability)
- **Scope:** Repository-side HA topology, Sentry wiring for backend/frontend, Site24x7 monitor catalog, and Qdrant ghost-service verification. AWS/Cloudflare/Site24x7/Sentry account actions remain external and require authorized credentials.

## 1. High Availability Topology (Repo-Side)

```text
Cloudflare (TLS Strict)
        │
        ▼
AWS Application Load Balancer (HTTP/HTTPS listener)
        │  Target Group health check: GET /actuator/health → 200 UP
        ▼
EC2 host :8080 -> backend-lb (nginx:1.27.5-alpine, passive failover)
        ├── backend-1 (Spring Boot replica, container :8080)
        └── backend-2 (Spring Boot replica, container :8080)
              ├── MySQL 8.4
              ├── MongoDB 7.0
              └── Redis 7.2
```

### Docker Compose Replicas (`infra/aws/docker-compose.{qa,prod}.yml`)
- `backend-1` and `backend-2` share a YAML anchor (`x-qa-backend-common` / `x-prod-backend-common`) with identical environment, healthchecks (`/actuator/health` must contain `"status":"UP"`), and dependencies.
- Both replicas expose only container port `8080`; no host port is published to avoid port collisions.
- `backend-lb` (`nginx-ha-lb.conf`) listens on host `8080` and load-balances round-robin across `backend-1:8080` and `backend-2:8080` with `max_fails=3 fail_timeout=10s` and `proxy_next_upstream` for automatic failover of idempotent requests.
- `backend-lb` waits only for both replica containers to start (`depends_on: condition: service_started`) so one unhealthy replica cannot block the load balancer from starting; passive failover routes around a failed replica.
- `X-Forwarded-Proto` preserves an upstream ALB/Cloudflare value via `map $http_x_forwarded_proto` with `$scheme` fallback for non-proxied requests.
- `X-Upstream-Server` is exposed only on `GET /actuator/health` (not on every response) so the CD verifier (`infra/aws/scripts/verify-ha-replicas.sh`) can confirm both replicas serve HTTP `200` with `"status":"UP"`. Comma-separated retry values from `$upstream_addr` are split and deduplicated.

### AWS ALB External Steps (authorized operator)
1. Keep the existing ALB target group pointing to the EC2 host on port `8080` (now served by `backend-lb`).
2. For zone-level HA, register a second EC2 instance in a different availability zone to the same target group (or migrate the stack to ECS/ASG) and enable cross-zone load balancing.
3. Keep ALB health check path `/actuator/health` with HTTP `200`, interval `15s`, timeout `5s`, healthy threshold `2`, unhealthy threshold `3`.
4. Confirm failover by stopping one backend replica (`docker compose ... stop backend-2`) and verifying `/actuator/health` still returns `200 UP` through the ALB.

## 2. Sentry Activation (Backend + Frontend)

### Backend (Spring Boot 3 / Java 21)
- Dependency: `io.sentry:sentry-spring-boot-starter-jakarta` in `apps/backend/infrastructure/pom.xml` (version managed in parent POM).
- Config: `application-qa.yml` (`traces-sample-rate=1.0`) and `application-prod.yml` (`traces-sample-rate=0.2`), `send-default-pii: false`.
- Runtime env injected by Compose: `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, `SENTRY_TRACES_SAMPLE_RATE`, `SENTRY_RELEASE`.
- If `SENTRY_DSN` is empty, the Sentry starter initializes disabled (no events sent).

### Frontend (React Shell)
- Dependency: `@sentry/react`.
- Init: `apps/shell/src/bootstrap.tsx` calls `initEspacioSentry()`; config is built in `apps/shell/src/observability/sentry.ts`.
- Build-time env: `VITE_SENTRY_DSN`, `VITE_APP_ENV` (`qa`/`prod`), `VITE_SENTRY_RELEASE` passed by `cd-qa-deploy.yml` and `cd-prod-deploy.yml`.
- `RemoteErrorBoundary` reports federated remote errors with `remote` tag and component stack context, `sendDefaultPii: false`.

### Sentry External Steps (authorized operator)
1. Create/confirm QA and PROD Sentry projects.
2. Add GitHub repository/environment secrets: `SENTRY_DSN` (backend/QA smoke), `VITE_SENTRY_DSN` (frontend build).
3. Run `node infra/observability/sentry-wiring.mjs --verify-contract` and, with a real QA DSN, `node infra/observability/sentry-wiring.mjs --send-test`.
4. Trigger a controlled frontend error in QA/PROD and confirm the event appears with `environment` and release metadata.

## 3. Site24x7 Activation

- Monitor catalog: `infra/observability/site24x7-monitors.json`.
- Validator/exporter: `infra/observability/site24x7-wiring.mjs` (`--verify` or `--print-payloads`).
- Monitored PROD endpoints: Shell, API `/actuator/health` (keyword `"status":"UP"`), Public Catalog API, and Keycloak OIDC discovery; QA Shell and API health are also included.
- Override endpoints with env vars (`PROD_SHELL_URL`, `PROD_API_HEALTH_URL`, `PROD_API_CATALOG_URL`, `PROD_AUTH_DISCOVERY_URL`, `QA_SHELL_URL`, `QA_API_HEALTH_URL`) when Cloudflare/DNS values differ.
- Full activation and alert-profile steps: [`docs/observability/site24x7-monitoring.md`](../../docs/observability/site24x7-monitoring.md).

## 4. Qdrant Ghost Service Verification

- `infra/aws/docker-compose.qa.yml` and `infra/aws/docker-compose.prod.yml` contain no Qdrant service or dependency (retired in `GPWP-172`).
- Regression guard: `infra/ops/ha-config.test.mjs` asserts no `qdrant` reference is reintroduced and validates replica/Sentry wiring.

## 5. Local Verification Commands

```bash
node --test infra/ops/*.test.mjs infra/security/*.test.mjs infra/observability/*.test.mjs
node infra/observability/site24x7-wiring.mjs --verify
docker compose -f infra/aws/docker-compose.qa.yml --env-file infra/docker/.env config -q
docker compose -f infra/aws/docker-compose.prod.yml --env-file infra/docker/.env config -q
```
