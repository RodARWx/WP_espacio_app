# CI/CD Testing Pipeline Runbook (`GPWP-186`)

- **Ticket:** `GPWP-186` (`[S5-OPS-03] Run Full CI/CD Testing Pipeline (Unit, Functional, E2E, k6) and Deploy Final PROD`)
- **Owner:** Sebastián Escuntar (DevOps)
- **Workflows:** `.github/workflows/ci-base-pipeline.yml`, `.github/workflows/cd-qa-deploy.yml`, `.github/workflows/cd-prod-deploy.yml`

## 1. Pipeline Overview

`ci-base-pipeline.yml` runs on:
- `pull_request` targeting `develop`, `qa`, or `main`
- `push` (merge) to `develop`, `qa`, or `main`
- `workflow_dispatch`
- `workflow_call` (reused as release gate by QA and PROD CD pipelines)

| Job | What it proves | Key commands |
|---|---|---|
| `lint-and-build` | Workspace lint + production builds | `pnpm turbo run lint`, `pnpm turbo run build` |
| `unit-tests` | Frontend/Node/ops/security unit tests + Maven unit/architecture tests + monorepo/secret audit + pipeline contract | `pnpm turbo run test`, `node --test infra/ops/*.test.mjs infra/security/*.test.mjs`, `node infra/ops/ci-cd-pipeline-verify.mjs .`, `node infra/ops/monorepo-audit.mjs .`, `mvn -B test` |
| `functional-tests` | Backend `@SpringBootTest` integration/functional suite + real HTTP smoke against the packaged Spring Boot jar (`functional` profile) | `mvn -B test -Dtest='*IntegrationTest,VisitSchedulingControllerTest' ...`, `node infra/ops/functional-api-smoke.mjs` |
| `e2e-playwright` | Playwright E2E specs for auth PKCE, catalog, public QR, visit scheduling/offline sync | `pnpm test:e2e` |
| `k6-load-tests` | k6 smoke + CI-sized ramping-VU load test against the packaged backend with thresholds (k6 2.4.0 tarball verified via pinned SHA-256 before install) | `sha256sum -c`, `k6 run .../smoke.js`, `k6 run --env K6_PROFILE=ci .../load.js` |
| `solid-checklist-gate` | PR body contains SRP/OCP/LSP/ISP/DIP justifications (PRs only) | grep gate |
| `docker-build-verify` | All app Dockerfiles build locally without pushing | `docker build` |

## 2. Functional Profile (`application-functional.yml`)

The `functional` Spring profile starts the real Spring Boot application with in-memory adapters, excluding JDBC/JPA/Flyway/Mongo auto-configuration and disabling the Redis health indicator. This enables CI verification without external MySQL, MongoDB, Redis, or Keycloak services while still exercising the real HTTP controllers, security filter chain, CORS and serialization.

```bash
mvn -B -f apps/backend/pom.xml -pl infrastructure -am package -DskipTests
java -jar apps/backend/infrastructure/target/espacio-infrastructure-*.jar \
  --spring.profiles.active=functional --server.port=8080
node infra/ops/functional-api-smoke.mjs --base-url http://127.0.0.1:8080
```

## 3. k6 Load Tests

Scripts live in `infra/observability/k6/` (`shared.js`, `smoke.js`, `load.js`). Profiles:
- `K6_PROFILE=ci`: 5 VUs for ~16 s (GitHub Actions)
- `K6_PROFILE=load`: 10 VUs for ~55 s (default manual)
- `K6_PROFILE=stress`: 25 VUs for ~55 s (manual capacity check)

Thresholds: `http_req_failed < 1%`, `http_req_duration p95 < 750 ms`, `p99 < 1500 ms`, `checks > 99%`.

See `infra/observability/README.md` for local commands.

## 4. QA & PROD Promotion (`develop -> qa -> main`)

1. Merge feature/ops PR into `develop` after `ci-base-pipeline` + `owasp-qa-gate` pass.
2. Open `develop -> qa` PR; all CI checks run on the PR.
3. On push to `qa`, `cd-qa-deploy.yml` first runs the reusable `ci-release-gate` (full CI pipeline) with only explicit `TURBO_TOKEN`/`TURBO_TEAM` secrets (no `secrets: inherit`). Only if green:
   - builds/pushes QA images tagged `qa-<sha>` and `qa-latest`;
   - syncs S3 frontends;
   - deploys `infra/aws/docker-compose.qa.yml` only after verifying that `backend`, `shell`, and `public-qr` each resolve the exact `qa-<sha>` tag (anchored per-service check), then verifies `/actuator/health`, `:80/healthz`, `:8083/healthz` on EC2.
4. Verify QA smoke/functional checks, then open `qa -> main` release PR (approval by `JuanGuevara90` per governance).
5. On merge to `main` (or manual dispatch), `cd-prod-deploy.yml` runs:
   - `ci-release-gate` (same reusable pipeline: Unit, Functional, E2E, k6) with only explicit `TURBO_TOKEN`/`TURBO_TEAM` secrets;
   - builds/pushes PROD images `prod-<sha>` + `prod-latest`;
   - syncs S3 frontends;
   - deploys `infra/aws/docker-compose.prod.yml` only after validating that `backend`, `shell`, and `public-qr` each resolve the exact `prod-<sha>` tag, then waits for `/actuator/health` (`:8080`), `/healthz` (`:80`) and public-qr `/healthz` (`:8083`);
   - final `verify-prod-alb-health` job checks `${PROD_API_GATEWAY_URL}/actuator/health` (`status: UP`) and `/api/v1/public/properties` (`200`) through the PROD ALB.

## 5. External / Pending Steps (not executable from repo)

- Actual QA/PROD deployments require configured GitHub Environment secrets (`DOCKERHUB_*`, `*_EC2_*`, `*_S3_*`, optional `*_API_GATEWAY_URL`) and reachable EC2/ALB/S3 infrastructure.
- Merging `qa -> main` requires release-owner approval (`JuanGuevara90`); this ticket delivers the automated pipeline but does not merge release branches or deploy live PROD.
- Backend Stripe webhook functional flow (`GPWP-182`) and external Keycloak/Cloudflare (`GPWP-184`) remain separate dependencies.
