# ESPACIO Environment Setup & Execution Runbook (Local, QA & Production)

- **Jira Ticket:** [GPWP-136](https://sistemas-uce.atlassian.net/browse/GPWP-136)
- **Owner:** Jhostin Molina
- **Date:** 2026-12-14
- **Scope:** Step-by-step instructions to configure, start, deploy, and verify `WP_espacio_app` across **Local**, **QA**, and **Production** environments.
- **Related Runbook:** [`docs/runbooks/live-release-qa-to-main.md`](./live-release-qa-to-main.md)

---

## 1. Prerequisites & Environment Matrix

### Local Tooling Prerequisites
- **Node.js:** `22+`
- **pnpm:** `9.15.0` (matches `.github/workflows/ci-base-pipeline.yml`)
- **Java:** `21 LTS`
- **Maven:** `3.9+`
- **Docker & Docker Compose v2:** required for local infrastructure containers and EC2 deployments
- **Optional (Manual Cloud Ops):** AWS CLI v2 and SSH key access for EC2 QA/PROD maintenance

### Environment Overview

| Attribute | Local (`local`) | QA / Staging (`qa`) | Production (`prod`) |
|---|---|---|---|
| **Git Branch** | `develop` / `feature/GPWP-*` | `qa` | `main` |
| **Spring Profile** | `local` | `qa` | `prod` |
| **Docker Compose Stack** | `infra/docker/docker-compose.local.yml` | `infra/aws/docker-compose.qa.yml` | `infra/aws/docker-compose.prod.yml` |
| **CD Workflow** | Manual local execution | `.github/workflows/cd-qa-deploy.yml` | `.github/workflows/cd-prod-deploy.yml` |
| **DockerHub Image Tags** | Local build | `espacioapp-qa-*:qa-latest` / `qa-<sha>` | `espacioapp-prod-*:prod-latest` / `prod-<sha>` |
| **Swagger / OpenAPI Policy** | Public (`swagger-public: true`) | Public (`swagger-public: true`) | Protected (`swagger-public: false`, `ROLE_ADMIN` required) |
| **Postman Environment** | `LOCAL.postman_environment.json` | `QA.postman_environment.json` | `PROD.postman_environment.json` |

---

## 2. Local Environment (`local`)

### 2.1 Configure Environment Variables
1. Copy the infrastructure template and fill in local credentials (never commit `.env` files):
   ```powershell
   Copy-Item infra/docker/.env.example infra/docker/.env
   ```
   Variable groups defined in `infra/docker/.env.example`:
   - `MYSQL_PORT`, `MYSQL_ROOT_PASSWORD`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`
   - `MONGO_PORT`, `MONGO_INITDB_ROOT_USERNAME`, `MONGO_INITDB_ROOT_PASSWORD`, `MONGO_DATABASE`
   - `REDIS_PORT`, `REDIS_PASSWORD`
   - `QDRANT_HTTP_PORT`, `QDRANT_GRPC_PORT`
   - `KEYCLOAK_PORT`, `KEYCLOAK_ADMIN`, `KEYCLOAK_ADMIN_PASSWORD`
   - `N8N_PORT`, `N8N_USER`, `N8N_PASSWORD`, `N8N_ENCRYPTION_KEY`
2. *(Optional)* Configure frontend build/dev variables and Keycloak QA RBAC test variables:
   ```powershell
   Copy-Item apps/shell/.env.example apps/shell/.env
   Copy-Item infra/keycloak/.env.example infra/keycloak/.env
   ```

### 2.2 Start the Local Infrastructure Stack
Start MySQL 8.4, MongoDB 7.0, Redis 7.2, Qdrant, Keycloak 26, and n8n:
```powershell
docker compose --env-file infra/docker/.env -f infra/docker/docker-compose.local.yml up -d
```

To also start the local Nginx load balancer and gateway replicas (`--profile lb`):
```powershell
docker compose --env-file infra/docker/.env -f infra/docker/docker-compose.local.yml --profile lb up -d
```

| Service | Container Name | Default Host Port | Notes |
|---|---|---|---|
| MySQL 8.4 | `espacio-mysql` | `3306` | Database `espacio_db` |
| MongoDB 7.0 | `espacio-mongodb` | `27017` | Database `espacio_docs` |
| Redis 7.2 | `espacio-redis` | `6379` | Append-only + password auth |
| Qdrant | `espacio-qdrant` | `6333` (HTTP), `6334` (gRPC) | Vector store |
| Keycloak 26 | `espacio-keycloak` | `8443` (maps to `8080`) | `start-dev` backed by MySQL |
| n8n | `espacio-n8n` | `5678` | Basic auth enabled |
| Nginx LB (`lb` profile) | `espacio-nginx-lb` | `8090` (replicas `8081`, `8082`) | Health endpoint `/healthz` |

### 2.3 Start Backend & API Gateway (Java 21 + Maven)
Run from the repository root:

- **Backend API (`espacio-infrastructure`, default port `8080`):**
  ```powershell
  mvn -f apps/backend/pom.xml -pl infrastructure -am spring-boot:run -Dspring-boot.run.profiles=local
  ```
  - Health check: `http://localhost:8080/actuator/health`
  - Swagger UI: `http://localhost:8080/swagger-ui/index.html`
  - OpenAPI JSON: `http://localhost:8080/v3/api-docs`
- **API Gateway (`espacio-api-gateway`):**
  Default `SERVER_PORT` is `8080`. If running concurrently with the backend on the same host, override `SERVER_PORT` (e.g., `8085`):
  ```powershell
  $env:SERVER_PORT = "8085"
  mvn -f apps/api-gateway/pom.xml spring-boot:run -Dspring-boot.run.profiles=local
  ```

### 2.4 Start Frontend & Multi-Platform Workspaces (`pnpm` + Turborepo)
Install workspace dependencies once:
```powershell
pnpm install
```

| App / Package | Command | Port / Output |
|---|---|---|
| Host Shell (`shell`) | `pnpm --filter shell run dev -- --host 0.0.0.0` | `http://localhost:5000` |
| Catalog MFE (`@espacio/mf-catalog`) | `pnpm --filter @espacio/mf-catalog run dev` | `http://localhost:5001` (`remoteEntry.js`) |
| Public QR Astro (`@espacio/public-qr`) | `pnpm --filter @espacio/public-qr run dev` | `http://localhost:4321` |
| Storybook (`@espacio/ui`) | `pnpm --filter @espacio/ui run storybook` | `http://localhost:6006` |
| Mobile Android (Capacitor) | `pnpm --filter @espacio/mobile run build && npx cap sync android && npx cap run android` | Android APK targeting QA API |
| Desktop (Electron) | `pnpm --filter @espacio/desktop run build && pnpm --filter @espacio/desktop run electron:dev` | Desktop app targeting QA API |

### 2.5 Local Verification & Teardown
```powershell
# Workspace lint, build, and unit tests
pnpm turbo run lint build test

# Security guard unit tests
node --test infra/security/*.test.mjs

# Full Maven reactor unit & architecture tests
mvn -B test

# Stop local containers (add -v only if you want to wipe database volumes)
docker compose -f infra/docker/docker-compose.local.yml down
```

---

## 3. QA Environment (`qa`)

### 3.1 Automated Deployment (`cd-qa-deploy.yml`)
Merging an approved PR from `develop` into `qa` (or running `workflow_dispatch`) triggers `.github/workflows/cd-qa-deploy.yml`:
1. **`build-and-push-qa-images`:** Builds and pushes `espacioapp-qa-backend`, `espacioapp-qa-shell`, and `espacioapp-qa-public-qr` to DockerHub with tags `qa-<sha>` and `qa-latest`.
2. **`deploy-qa-s3`:** Builds `shell` and `@espacio/public-qr` injecting `VITE_API_GATEWAY_URL` (`vars.QA_API_GATEWAY_URL`) and syncs `dist/` to `QA_S3_SHELL_BUCKET` and `QA_S3_PUBLIC_QR_BUCKET`.
3. **`deploy-qa-ec2`:** Connects via SSH to the QA EC2 host (`/opt/espacio`), pulls `origin/qa`, pulls and restarts `infra/aws/docker-compose.qa.yml`, and polls `http://127.0.0.1:8080/actuator/health` and `http://127.0.0.1:80/healthz`.

### 3.2 Required GitHub Secrets & Server Variables (Names Only)
- **GitHub Actions Secrets (QA):** `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` (required for temporary AWS Academy sessions), `AWS_REGION`, `QA_S3_SHELL_BUCKET`, `QA_S3_PUBLIC_QR_BUCKET`, `QA_EC2_HOST`, `QA_EC2_USER`, `QA_EC2_SSH_KEY`, `TURBO_TOKEN`, `TURBO_TEAM`.
- **GitHub Actions Variables:** `QA_API_GATEWAY_URL`.
- **EC2 `/opt/espacio/.env`:** `MYSQL_ROOT_PASSWORD`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MONGO_INITDB_ROOT_USERNAME`, `MONGO_INITDB_ROOT_PASSWORD`, `MONGO_DATABASE`, `REDIS_PASSWORD`, `SENTRY_DSN`, `KEYCLOAK_JWKS_URI`.

### 3.3 Manual QA Startup & Health Verification (SSH on EC2)
```bash
cd /opt/espacio
git pull origin qa
docker compose --env-file /opt/espacio/.env -f infra/aws/docker-compose.qa.yml pull
docker compose --env-file /opt/espacio/.env -f infra/aws/docker-compose.qa.yml up -d --remove-orphans
docker compose --env-file /opt/espacio/.env -f infra/aws/docker-compose.qa.yml ps

# Health & observability checks
curl -sf http://127.0.0.1:8080/actuator/health
curl -sf http://127.0.0.1:80/healthz
docker logs --tail=200 espacio-qa-backend
docker stats --no-stream
```
In QA (`application-qa.yml`), `espacio.security.swagger-public: true` keeps `/swagger-ui/index.html` and `/v3/api-docs` accessible for API testing with `packages/contracts/postman/QA.postman_environment.json`.

---

## 4. Production Environment (`prod`)

### 4.1 Release Promotion & Automated Deployment (`cd-prod-deploy.yml`)
Production releases follow the Dual PR Gate from `qa` → `main` (see [`docs/runbooks/live-release-qa-to-main.md`](./live-release-qa-to-main.md)). Pushing to `main` (or triggering `workflow_dispatch`) executes `.github/workflows/cd-prod-deploy.yml`:
1. **`build-and-push-prod-images`:** Builds and pushes `espacioapp-prod-backend`, `espacioapp-prod-shell`, and `espacioapp-prod-public-qr` (`prod-<sha>`, `prod-latest`).
2. **`deploy-prod-s3`:** Builds `shell` and `@espacio/public-qr` with `VITE_API_GATEWAY_URL` (`vars.PROD_API_GATEWAY_URL`) and syncs `dist/` to `PROD_S3_SHELL_BUCKET` and `PROD_S3_PUBLIC_QR_BUCKET`.
3. **`deploy-prod-ec2`:** Connects via SSH to the PROD EC2 host (`/opt/espacio`), pulls `origin/main`, restarts `infra/aws/docker-compose.prod.yml` (`SPRING_PROFILES_ACTIVE=prod`), and verifies `/actuator/health` (`:8080`) and `/healthz` (`:80`).

### 4.2 Production Security & Configuration Differences (`application-prod.yml`)
- **Swagger / OpenAPI locked down:** `espacio.security.swagger-public: false` — unauthenticated requests to `/v3/api-docs` or `/swagger-ui/**` return `401 Unauthorized`; only JWT tokens carrying `ROLE_ADMIN` are permitted (`403 Forbidden` for `ROLE_VISITOR` or `ROLE_OWNER`).
- **Keycloak JWKS:** `KEYCLOAK_JWKS_URI` defaults to `https://auth.espacio.app/realms/espacio/protocol/openid-connect/certs` unless overridden in `/opt/espacio/.env`.
- **GitHub Secrets (PROD):** `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN`, `AWS_REGION`, `PROD_S3_SHELL_BUCKET`, `PROD_S3_PUBLIC_QR_BUCKET`, `PROD_EC2_HOST`, `PROD_EC2_USER`, `PROD_EC2_SSH_KEY`, `TURBO_TOKEN`, `TURBO_TEAM` (plus `vars.PROD_API_GATEWAY_URL` and EC2 `/opt/espacio/.env`).

### 4.3 Manual PROD Verification, Release Tagging & Rollback
```bash
cd /opt/espacio
git pull origin main
docker compose --env-file /opt/espacio/.env -f infra/aws/docker-compose.prod.yml pull
docker compose --env-file /opt/espacio/.env -f infra/aws/docker-compose.prod.yml up -d --remove-orphans

# Verify service health and PROD Swagger protection (expected: 401 when unauthenticated)
curl -sf http://127.0.0.1:8080/actuator/health
curl -sf http://127.0.0.1:80/healthz
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8080/v3/api-docs
```
After verifying production health, tag the release on `main` (`git tag -a vX.Y.Z -m "..." && git push origin vX.Y.Z`). For revert or emergency hotfix steps, follow [`docs/runbooks/live-release-qa-to-main.md`](./live-release-qa-to-main.md).

---

## 5. Quick Troubleshooting

| Symptom | Likely Cause | Resolution |
|---|---|---|
| `docker compose up` fails with empty env vars | `infra/docker/.env` (or `/opt/espacio/.env`) missing | Copy `.env.example` to `.env` and pass `--env-file` explicitly. |
| Port `8080` already in use locally | Backend and API Gateway both default to `8080` | Set `$env:SERVER_PORT = "8085"` before starting `apps/api-gateway`. |
| AWS S3 deploy fails with `ExpiredToken` | AWS Academy temporary credentials rotated | Refresh `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `AWS_SESSION_TOKEN` in GitHub Secrets. |
| `GET /v3/api-docs` returns `401` in PROD | Expected behavior (`swagger-public: false`) | Authenticate with a Keycloak `ROLE_ADMIN` JWT or test Swagger in QA/Local. |
