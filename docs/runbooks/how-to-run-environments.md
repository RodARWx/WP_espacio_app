# ESPACIO Step-by-Step Environment Setup & Runbook (Local, QA & Production)

- **Jira Ticket:** [GPWP-136](https://sistemas-uce.atlassian.net/browse/GPWP-136)
- **Owner:** Jhostin Molina
- **Last Updated:** 2026-12-14
- **Goal:** Provide a complete, zero-guesswork walkthrough so any developer, QA engineer, or instructor can clone, configure, start, deploy, and verify `WP_espacio_app` across **Local**, **QA**, and **Production**.
- **Related Release Runbook:** [`docs/runbooks/live-release-qa-to-main.md`](./live-release-qa-to-main.md)

---

## 1. Prerequisites & Initial Clone (Step 0)

Before starting any environment, verify you have the required tools installed on your machine:

```bash
node -v                  # Required: v22+
pnpm -v                  # Required: 9.15.0 (matches CI)
java -version            # Required: Java 21 LTS
mvn -v                   # Required: Maven 3.9+
docker --version         # Required for local containers & EC2 deployments
docker compose version   # Required: Docker Compose v2
```

If `pnpm` is not installed (or is a different version), enable it with Corepack:
```bash
corepack enable
corepack prepare pnpm@9.15.0 --activate
```

### Step 0 — Clone the Repository & Install Workspace Dependencies
Run these commands once from your terminal:
```bash
git clone https://github.com/RodARWx/WP_espacio_app.git
cd WP_espacio_app
git checkout develop
pnpm install
```
> **Expected result:** `pnpm install` finishes without dependency errors across all `apps/*` and `packages/*` workspaces.

---

## 2. Environment Comparison Matrix

| Attribute | Local (`local`) | QA / Staging (`qa`) | Production (`prod`) |
|---|---|---|---|
| **Source Git Branch** | `develop` / `feature/GPWP-*` | `qa` | `main` |
| **Spring Boot Profile** | `local` | `qa` | `prod` |
| **Docker Compose File** | `infra/docker/docker-compose.local.yml` | `infra/aws/docker-compose.qa.yml` | `infra/aws/docker-compose.prod.yml` |
| **Deployment Method** | Local terminal + Docker Desktop | `.github/workflows/cd-qa-deploy.yml` | `.github/workflows/cd-prod-deploy.yml` |
| **DockerHub Tags** | Built locally (optional) | `espacioapp-qa-*:qa-latest` | `espacioapp-prod-*:prod-latest` |
| **Swagger / OpenAPI** | Public (`swagger-public: true`) | Public (`swagger-public: true`) | Protected (`swagger-public: false`, `ROLE_ADMIN` JWT only) |
| **Postman Environment** | `LOCAL.postman_environment.json` | `QA.postman_environment.json` | `PROD.postman_environment.json` |

---

## 3. Running Locally (`local`) — Step-by-Step

Follow Steps 1 through 8 **in order**. Make sure **Docker Desktop is running** before Step 2.

### Step 1 — Create Your Local `.env` Files
Never commit `.env` files to Git. Copy the templates first:

**Windows PowerShell:**
```powershell
Copy-Item infra/docker/.env.example infra/docker/.env
Copy-Item apps/shell/.env.example apps/shell/.env
Copy-Item infra/keycloak/.env.example infra/keycloak/.env
```

**macOS / Linux (Bash):**
```bash
cp infra/docker/.env.example infra/docker/.env
cp apps/shell/.env.example apps/shell/.env
cp infra/keycloak/.env.example infra/keycloak/.env
```

Open `infra/docker/.env` and replace the `change_me_*` placeholders with your local passwords:
- **MySQL 8.4:** `MYSQL_PORT` (`3306`), `MYSQL_ROOT_PASSWORD`, `MYSQL_DATABASE` (`espacio_db`), `MYSQL_USER` (`espacio_user`), `MYSQL_PASSWORD`
- **MongoDB 7.0:** `MONGO_PORT` (`27017`), `MONGO_INITDB_ROOT_USERNAME` (`espacio_mongo`), `MONGO_INITDB_ROOT_PASSWORD`, `MONGO_DATABASE` (`espacio_docs`)
- **Redis 7.2:** `REDIS_PORT` (`6379`), `REDIS_PASSWORD`
- **Qdrant:** `QDRANT_HTTP_PORT` (`6333`), `QDRANT_GRPC_PORT` (`6334`)
- **Keycloak 26:** `KEYCLOAK_PORT` (`8443`), `KEYCLOAK_ADMIN` (`admin`), `KEYCLOAK_ADMIN_PASSWORD`
- **n8n (GPWP-187):** `N8N_PORT` (`5678`), `N8N_USER` (`admin`), `N8N_PASSWORD`, `N8N_ENCRYPTION_KEY`, `N8N_WEBHOOK_SHARED_SECRET`, `N8N_NOTIFICATION_FROM_EMAIL` (see [`infra/n8n/README.md`](../../infra/n8n/README.md))

Open `apps/shell/.env` and confirm local URLs match your setup:
- `VITE_API_GATEWAY_URL=http://localhost:8080`
- `VITE_MF_CATALOG_URL=http://localhost:5001/remoteEntry.js`

---

### Step 2 — Start Local Databases & Infrastructure Containers
Run from the repository root:
```bash
docker compose --env-file infra/docker/.env -f infra/docker/docker-compose.local.yml up -d
```

*(Optional)* If you also want to test the local Nginx load balancer and gateway replicas:
```bash
docker compose --env-file infra/docker/.env -f infra/docker/docker-compose.local.yml --profile lb up -d
```

Check that the containers are up and healthy:
```bash
docker compose --env-file infra/docker/.env -f infra/docker/docker-compose.local.yml ps
```

| Service | Container Name | Host Port | Local Purpose |
|---|---|---|---|
| MySQL 8.4 | `espacio-mysql` | `3306` | Relational database (`espacio_db`) |
| MongoDB 7.0 | `espacio-mongodb` | `27017` | Document & audit database (`espacio_docs`) |
| Redis 7.2 | `espacio-redis` | `6379` | 10-min distributed TimeSlot locks |
| Qdrant | `espacio-qdrant` | `6333` / `6334` | Vector store (optional RAG experiments) |
| Keycloak 26 | `espacio-keycloak` | `8443` | OIDC / PKCE identity provider (`start-dev`) |
| n8n | `espacio-n8n` | `5678` | Automation workflows (GPWP-187 visit/payment notification webhook; import instructions in [`infra/n8n/README.md`](../../infra/n8n/README.md)) |
| Nginx LB (`--profile lb`) | `espacio-nginx-lb` | `8090` (replicas `8081`, `8082`) | Local load balancer simulation |

---

### Step 2b — *(Optional)* Import and Verify the n8n Workflow (GPWP-187)
After the stack is running, import the visit/payment notification workflow and activate it in the n8n UI (bind the SMTP credential first):
```bash
docker compose --env-file infra/docker/.env -f infra/docker/docker-compose.local.yml exec n8n \
  n8n import:workflow --input=/workflows/espacio-visit-payment-notifications.json
```
Verify the workflow contract and fixtures offline at any time:
```bash
node infra/n8n/verify-n8n-workflows.mjs --verify
node --test infra/n8n/*.test.mjs
```
> Full webhook URL, headers, payload schema and smoke-test curl command: [`infra/n8n/README.md`](../../infra/n8n/README.md).

### Step 3 — Start the Spring Boot Backend (Terminal 1)
`apps/backend` is a multi-module Maven reactor (`domain`, `application`, `scheduling-lock`, `infrastructure`), and the Spring Boot runnable app lives inside `infrastructure`. Therefore, run with `-pl infrastructure -am`:

```bash
mvn -f apps/backend/pom.xml -pl infrastructure -am spring-boot:run -Dspring-boot.run.profiles=local
```

> **Temporary workaround (pending DevOps DX fix):** `infra/docker/docker-compose.local.yml` does not yet include a `backend` service, and root `package.json` has no `backend:dev` script. Because Spring Boot does **not** auto-load `.env` files and expects `SPRING_DATASOURCE_PASSWORD` (not `MYSQL_PASSWORD`), running `mvn spring-boot:run` alone falls back to `change_me_mysql_password` and fails with MySQL `Access denied (1045)`. **Once DevOps adds the `backend` service to Compose or a `.env`-mapping script, this workaround will no longer be needed.**

**Temporary Windows PowerShell startup (loads `infra/docker/.env` and maps vars):**
```powershell
Get-Content infra/docker/.env | Where-Object { $_ -match '^\s*[^#].*=' } | ForEach-Object {
    $k, $v = $_ -split '=', 2
    [Environment]::SetEnvironmentVariable($k.Trim(), $v.Trim().Trim('"'), "Process")
}

$env:SPRING_PROFILES_ACTIVE = "local"
$env:SPRING_DATASOURCE_URL = "jdbc:mysql://localhost:3306/$($env:MYSQL_DATABASE)?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=America/Guayaquil"
$env:SPRING_DATASOURCE_USERNAME = $env:MYSQL_USER
$env:SPRING_DATASOURCE_PASSWORD = $env:MYSQL_PASSWORD
$env:SPRING_DATA_MONGODB_URI = "mongodb://$($env:MONGO_INITDB_ROOT_USERNAME):$($env:MONGO_INITDB_ROOT_PASSWORD)@localhost:27017/$($env:MONGO_DATABASE)?authSource=admin"

# Optional: Stripe Test Mode (GPWP-182) — fixed $5.00 USD deposit (500 cents)
$env:STRIPE_SECRET_KEY = "sk_test_<your_key>"
$env:STRIPE_WEBHOOK_SECRET = "whsec_<from_stripe_cli>"
$env:STRIPE_DEPOSIT_CENTS = "500"

mvn -f apps/backend/pom.xml -pl infrastructure -am spring-boot:run
```

> **Expected result:** Spring Boot starts on port **`8080`** (`Started EspacioBackendApplication`).

Verify the backend is healthy in another terminal (or browser):
```bash
curl -sf http://localhost:8080/actuator/health
```
- Expected response: `{"status":"UP",...}`
- Swagger UI (public in `local`): `http://localhost:8080/swagger-ui/index.html`
- OpenAPI JSON: `http://localhost:8080/v3/api-docs`

---

### Step 4 — *(Optional)* Start the API Gateway (Terminal 2)
Both `apps/backend` and `apps/api-gateway` default to `SERVER_PORT=8080`. If you run the API Gateway on the same machine alongside the Backend, assign it a separate port (for example `8085`):

**Windows PowerShell:**
```powershell
$env:SERVER_PORT = "8085"
mvn -f apps/api-gateway/pom.xml spring-boot:run -Dspring-boot.run.profiles=local
```

**macOS / Linux (Bash):**
```bash
SERVER_PORT=8085 mvn -f apps/api-gateway/pom.xml spring-boot:run -Dspring-boot.run.profiles=local
```

Verify Gateway health:
```bash
curl -sf http://localhost:8085/actuator/health
```

---

### Step 5 — Start the Frontend Apps in Order (Terminals 3 to 6)
Because `shell` loads `mf-catalog` via Vite Module Federation (`http://localhost:5001/remoteEntry.js`), **start `@espacio/mf-catalog` before opening `shell`**:

1. **Terminal 3 — Catalog Remote Microfrontend (`@espacio/mf-catalog`, port `5001`):**
   ```bash
   pnpm --filter @espacio/mf-catalog run dev
   ```
   > Wait until Vite prints `http://localhost:5001/`.

2. **Terminal 4 — React Host Shell (`shell`, port `5000`):**
   ```bash
   pnpm --filter shell run dev -- --host 0.0.0.0
   ```
   > Open `http://localhost:5000` in your browser.

3. **Terminal 5 *(Optional)* — Public QR Astro Site (`@espacio/public-qr`, port `4321`):**
   ```bash
   pnpm --filter @espacio/public-qr run dev
   ```
   > Open `http://localhost:4321` in your browser.

4. **Terminal 6 *(Optional)* — UI Design System Storybook (`@espacio/ui`, port `6006`):**
   ```bash
   pnpm --filter @espacio/ui run storybook
   ```
   > Open `http://localhost:6006` in your browser.

---

### Step 6 — *(Optional)* Run Mobile or Desktop Wrappers
- **Mobile (Capacitor Android):**
  ```bash
  pnpm --filter @espacio/mobile run build
  npx cap sync android
  npx cap run android
  ```
- **Desktop (Electron):**
  ```bash
  pnpm --filter @espacio/desktop run build
  pnpm --filter @espacio/desktop run electron:dev
  ```

---

### Step 7 — Run Local Verification Suites
Before opening a Pull Request, verify all checks pass locally:
```bash
# 1. Lint, build, and unit tests across JS/TS workspaces
pnpm turbo run lint build test

# 2. Security, ops & n8n contract guard tests
node --test infra/ops/*.test.mjs infra/security/*.test.mjs infra/n8n/*.test.mjs
node infra/n8n/verify-n8n-workflows.mjs --verify

# 3. Java 21 Maven unit, functional, security & hexagonal architecture tests
mvn -B test

# 4. Functional HTTP smoke against the real backend (offline in-memory profile)
mvn -B -f apps/backend/pom.xml -pl infrastructure -am package -DskipTests
java -jar apps/backend/infrastructure/target/espacio-infrastructure-*.jar \
  --spring.profiles.active=functional --server.port=8080 &
node infra/ops/functional-api-smoke.mjs --base-url http://127.0.0.1:8080

# 5. k6 smoke + CI load profile (requires k6 2.4.0 installed; see infra/observability/README.md)
k6 run --env BASE_URL=http://127.0.0.1:8080 infra/observability/k6/smoke.js
k6 run --env BASE_URL=http://127.0.0.1:8080 --env K6_PROFILE=ci infra/observability/k6/load.js

# 6. Verify CI/CD workflow contract
node infra/ops/ci-cd-pipeline-verify.mjs .
```
> **Expected result:** All Turborepo tasks succeed, all Node test suites (`ops`, `security`, `observability`, `n8n`) pass, the n8n workflow contract verifier prints `PASS`, `mvn -B test` reports `BUILD SUCCESS`, the functional smoke reports `7/7 passed`, and both k6 runs meet their thresholds. Full pipeline details: [`docs/runbooks/ci-cd-testing-pipeline.md`](./ci-cd-testing-pipeline.md).

---

### Step 8 — Stop or Reset Local Containers
```bash
# Stop containers while keeping database data
docker compose -f infra/docker/docker-compose.local.yml down

# Stop containers AND delete database volumes (clean reset)
docker compose -f infra/docker/docker-compose.local.yml down -v
```

---

## 4. Running / Deploying QA (`qa`) — Step-by-Step

The QA environment runs on **AWS S3** (static frontends) + **AWS EC2 behind ALB** (`infra/aws/docker-compose.qa.yml`).

### Option A — Automated Deployment via GitHub Actions (`cd-qa-deploy.yml`)

1. **Verify GitHub Secrets & Variables exist in the `qa` environment:**
   - **Secrets:** `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` (AWS Academy temporary token), `AWS_REGION`, `QA_S3_SHELL_BUCKET`, `QA_S3_PUBLIC_QR_BUCKET`, `QA_EC2_HOST`, `QA_EC2_USER`, `QA_EC2_SSH_KEY`, `TURBO_TOKEN`, `TURBO_TEAM`, `SENTRY_DSN`, `VITE_SENTRY_DSN`.
   - **Variables:** `QA_API_GATEWAY_URL`.
2. **Trigger the QA deployment:**
   - Either merge an approved PR from `develop` into `qa`, **or**
   - Go to GitHub **Actions → `QA Deploy to AWS EC2` → `Run workflow`** on branch `qa`.
3. **Monitor the pipeline jobs:**
   - `ci-release-gate`: reusable full CI gate (Unit, Functional, E2E, k6) that must pass before any QA deployment.
   - `build-and-push-qa-images`: pushes `espacioapp-qa-backend`, `espacioapp-qa-shell`, and `espacioapp-qa-public-qr` (`qa-<sha>` and `qa-latest`) to DockerHub.
   - `deploy-qa-s3`: builds `shell` and `@espacio/public-qr` with `VITE_API_GATEWAY_URL` and syncs `dist/` to QA S3 buckets.
   - `deploy-qa-ec2`: SSHs into `/opt/espacio`, pulls `origin/qa`, runs `docker compose --env-file /opt/espacio/.env -f infra/aws/docker-compose.qa.yml pull && up -d --remove-orphans` pinned to `QA_IMAGE_TAG=qa-<sha>`, and verifies `127.0.0.1:8080/actuator/health`, `127.0.0.1:80/healthz`, and `127.0.0.1:8083/healthz`.
4. **Verify QA post-deploy:**
   - Check `/actuator/health` and `/healthz` return `200`.
   - Open QA Swagger UI (`/swagger-ui/index.html`, public in `qa` per `application-qa.yml`).
   - Run smoke requests using `packages/contracts/postman/QA.postman_environment.json`.

### Option B — Manual Startup / Recovery on QA EC2 via SSH
If you need to restart or inspect QA directly on the EC2 server:
1. **Connect to the QA EC2 host:**
   ```bash
   ssh -i <path-to-qa-key.pem> <QA_EC2_USER>@<QA_EC2_HOST>
   ```
2. **Confirm `/opt/espacio/.env` has all required runtime variables:**
   `MYSQL_ROOT_PASSWORD`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MONGO_INITDB_ROOT_USERNAME`, `MONGO_INITDB_ROOT_PASSWORD`, `MONGO_DATABASE`, `REDIS_PASSWORD`, `SENTRY_DSN`, `KEYCLOAK_JWKS_URI`, `KEYCLOAK_ADMIN_PASSWORD`, `KEYCLOAK_DB_PASSWORD` (optional: `KEYCLOAK_DB_NAME`, `KEYCLOAK_DB_USER`, `KEYCLOAK_HOSTNAME`, `SENTRY_ENVIRONMENT`, `SENTRY_TRACES_SAMPLE_RATE`, `SENTRY_RELEASE`).
   If you enable the optional QA n8n profile (`--profile n8n`, see [`infra/n8n/README.md`](../../infra/n8n/README.md)), also set `N8N_ENCRYPTION_KEY`, `N8N_WEBHOOK_SHARED_SECRET`, and `N8N_NOTIFICATION_FROM_EMAIL` before starting `n8n`.
3. **Pull latest `qa` code & restart the Docker stack:**
   ```bash
   cd /opt/espacio
   git pull origin qa
   export DOCKERHUB_USERNAME="<your-dockerhub-username>"
   docker compose --env-file /opt/espacio/.env -f infra/aws/docker-compose.qa.yml pull
   docker compose --env-file /opt/espacio/.env -f infra/aws/docker-compose.qa.yml up -d --remove-orphans
   ```
4. **Verify running containers, logs, and health endpoints:**
   ```bash
   docker compose --env-file /opt/espacio/.env -f infra/aws/docker-compose.qa.yml ps
   curl -sf http://127.0.0.1:8080/actuator/health
   curl -sf http://127.0.0.1:80/healthz
   curl -sI http://127.0.0.1:8080/actuator/health | grep -i X-Upstream-Server
   docker logs --tail=200 espacio-qa-backend-1
   docker stats --no-stream
   ```
   - HA topology (two backend replicas behind `espacio-qa-backend-lb`) and failover verification: [`infra/aws/ha-alb-replicas-runbook.md`](../../infra/aws/ha-alb-replicas-runbook.md).

---

## 5. Running / Deploying Production (`prod`) — Step-by-Step

Production follows the **Dual PR Gate** from `qa` → `main` (see [`docs/runbooks/live-release-qa-to-main.md`](./live-release-qa-to-main.md)).

### Option A — Automated Release via GitHub Actions (`cd-prod-deploy.yml`)

1. **Pre-release checks:**
   - Confirm QA smoke tests passed and no blocking defects remain.
   - Confirm GitHub `prod` secrets/variables are current (especially `AWS_SESSION_TOKEN` if using AWS Academy, plus `PROD_S3_SHELL_BUCKET`, `PROD_S3_PUBLIC_QR_BUCKET`, `PROD_EC2_HOST`, `PROD_EC2_USER`, `PROD_EC2_SSH_KEY`, and `vars.PROD_API_GATEWAY_URL`).
2. **Promote `qa` → `main`:**
   - Open and approve the release PR `qa -> main` (with SOLID checklist & required CI checks green) and merge it to `main` (or trigger `PROD Deploy to AWS S3 & EC2` via `workflow_dispatch`).
3. **Wait for `.github/workflows/cd-prod-deploy.yml` to finish:**
   - `ci-release-gate` → reusable full CI gate (Unit, Functional, E2E, k6) before deployment
   - `build-and-push-prod-images` → `prod-<sha>` and `prod-latest`
   - `deploy-prod-s3` → S3 static sync for `shell` and `@espacio/public-qr`
   - `deploy-prod-ec2` → SSH pull & `docker compose --env-file /opt/espacio/.env -f infra/aws/docker-compose.prod.yml up -d --remove-orphans` pinned to `PROD_IMAGE_TAG=prod-<sha>` (`SPRING_PROFILES_ACTIVE=prod`) and verifies `/actuator/health`, `:80/healthz`, `:8083/healthz`
   - `verify-prod-alb-health` → verifies PROD ALB `/actuator/health` is `UP` and `/api/v1/public/properties` returns `200`
4. **Verify Production Security & Health:**
   - `/actuator/health` (`:8080`), `/healthz` (`:80`), and public-qr `/healthz` (`:8083`) return `200`.
   - **Critical PROD security check (`application-prod.yml`):** `espacio.security.swagger-public` is `false`. Verify unauthenticated `GET /v3/api-docs` returns **`401 Unauthorized`** (only `ROLE_ADMIN` JWTs are allowed; `ROLE_VISITOR`/`ROLE_OWNER` receive `403 Forbidden`).
5. **Tag the release on `main`:**
   ```bash
   git checkout main
   git pull origin main
   git tag -a v1.0.0 -m "Release v1.0.0: ESPACIO Production"
   git push origin v1.0.0
   ```

### Option B — Manual Recovery on PROD EC2 via SSH & Rollback
```bash
ssh -i <path-to-prod-key.pem> <PROD_EC2_USER>@<PROD_EC2_HOST>
cd /opt/espacio
git pull origin main
export DOCKERHUB_USERNAME="<your-dockerhub-username>"
docker compose --env-file /opt/espacio/.env -f infra/aws/docker-compose.prod.yml pull
docker compose --env-file /opt/espacio/.env -f infra/aws/docker-compose.prod.yml up -d --remove-orphans
docker compose --env-file /opt/espacio/.env -f infra/aws/docker-compose.prod.yml ps

# Health & PROD Swagger lockdown check (expected HTTP status: 401)
curl -sf http://127.0.0.1:8080/actuator/health
curl -sf http://127.0.0.1:80/healthz
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8080/v3/api-docs
```
If a production regression occurs, follow the `git revert` and hotfix procedure in [`docs/runbooks/live-release-qa-to-main.md`](./live-release-qa-to-main.md).

---

## 6. Troubleshooting Common Mistakes

| Symptom | Cause | Fix |
|---|---|---|
| `docker compose up` fails or warns about blank variables | `.env` file missing or `--env-file` omitted | Create `infra/docker/.env` (or `/opt/espacio/.env`) from `.env.example` and pass `--env-file`. |
| `mvn -f apps/backend/pom.xml spring-boot:run` fails on parent POM | `spring-boot-maven-plugin` is configured in `infrastructure` module | Run `mvn -f apps/backend/pom.xml -pl infrastructure -am spring-boot:run -Dspring-boot.run.profiles=local`. |
| `Access denied for user 'espacio_user'` (`SQL Error 1045`) on local backend startup | Spring Boot does not auto-load `infra/docker/.env` and falls back to `change_me_mysql_password` | *Temporary until DevOps DX fix:* export `SPRING_DATASOURCE_*` from `infra/docker/.env` before running Maven (see **Step 3**). |
| `Port 8080 was already in use` locally | Both Backend and API Gateway default to `8080` | Set `$env:SERVER_PORT = "8085"` (or `SERVER_PORT=8085`) before starting `apps/api-gateway`. |
| `shell` fails to load catalog remote in browser | `@espacio/mf-catalog` is not running on port `5001` | Start `pnpm --filter @espacio/mf-catalog run dev` before opening `http://localhost:5000`. |
| `pnpm --filter @espacio/shell` finds no package | Package name in `apps/shell/package.json` is `"shell"` | Use `pnpm --filter shell run dev -- --host 0.0.0.0`. |
| GitHub Actions S3 step fails with `ExpiredToken` | AWS Academy temporary credentials expired | Rotate `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `AWS_SESSION_TOKEN` in GitHub Secrets. |
| `GET /v3/api-docs` returns `401` in PROD | Expected behavior (`swagger-public: false`) | Authenticate with a `ROLE_ADMIN` Keycloak JWT or use QA/Local for Swagger. |
| n8n webhook returns `Unauthorized webhook` | Missing/invalid `x-webhook-secret` header or `N8N_WEBHOOK_SHARED_SECRET` not set in the n8n container | Set the secret in `.env`, restart n8n, and send the matching `x-webhook-secret` header (see `infra/n8n/README.md`). |
| n8n Send Email node fails after import | No SMTP credential bound to the node, or `N8N_NOTIFICATION_FROM_EMAIL` is empty | Bind an SMTP credential in the n8n UI and set `N8N_NOTIFICATION_FROM_EMAIL` in `.env`. |
