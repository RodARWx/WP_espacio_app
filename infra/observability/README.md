# Observability, Alerting & Load Testing (ODD)

- **Owner Role:** DevOps / SRE & Backend
- **Tech Stack:** Sentry.io, Site24x7, k6 / JMeter
- **Workspace Dependencies:** `apps/*`
- **Related Jira Tickets:** `GPWP-38, GPWP-41, GPWP-47, GPWP-48, GPWP-61, GPWP-186`

## Responsibility
ODD instrumentation standards: Sentry.io QA/PROD release rules, Site24x7 synthetic uptime monitors & alert thresholds, and k6 load-testing scripts for CI/CD gates.

## Active Wiring (`GPWP-185` / `GPWP-93`)

- **Sentry contract & smoke:** `sentry-wiring.mjs` (`--verify-contract`, `--send-test`) — see [`docs/observability/sentry-qa-wiring-contract.md`](../../docs/observability/sentry-qa-wiring-contract.md).
- **Backend Sentry:** `apps/backend/infrastructure/pom.xml` + `application-qa.yml` / `application-prod.yml` (`send-default-pii: false`, QA rate `1.0`, PROD rate `0.2`).
- **Frontend Sentry:** `apps/shell/src/observability/sentry.ts`, initialized from `bootstrap.tsx`, applied in `RemoteErrorBoundary`, configured through `VITE_SENTRY_DSN` / `VITE_APP_ENV` / `VITE_SENTRY_RELEASE`.
- **Site24x7 monitors:** `site24x7-monitors.json` + `site24x7-wiring.mjs` — see [`docs/observability/site24x7-monitoring.md`](../../docs/observability/site24x7-monitoring.md).
- **Tests:** `node --test infra/observability/*.test.mjs` (run in `ci-base-pipeline.yml`).

## k6 Load Testing (`infra/observability/k6/`)

| File | Purpose |
|---|---|
| `shared.js` | Shared `BASE_URL`/`PROPERTY_CODE` resolution, headers and common thresholds (`http_req_failed < 1%`, `p95 < 750 ms`, `p99 < 1500 ms`, checks `> 99%`). |
| `smoke.js` | Fast smoke check (1 VU / 3 iterations): `/actuator/health`, public catalog, public QR detail, unknown QR `404`, protected catalog `401`. |
| `load.js` | Ramping-VU load scenarios selected with `K6_PROFILE=ci|load|stress` (default `load`). |

### Run locally

Start the backend with the offline functional profile (in-memory adapters, no MySQL/Mongo/Redis/Keycloak required):

```bash
mvn -B -f apps/backend/pom.xml -pl infrastructure -am package -DskipTests
java -jar apps/backend/infrastructure/target/espacio-infrastructure-*.jar \
  --spring.profiles.active=functional --server.port=8080
```

Then, in another terminal:

```bash
# Smoke
k6 run --env BASE_URL=http://localhost:8080 infra/observability/k6/smoke.js

# CI-sized load profile (~16 s)
k6 run --env BASE_URL=http://localhost:8080 --env K6_PROFILE=ci infra/observability/k6/load.js

# Sustained load / stress profiles against QA (optional)
k6 run --env BASE_URL=http://localhost:8080 --env K6_PROFILE=load infra/observability/k6/load.js
k6 run --env BASE_URL=http://localhost:8080 --env K6_PROFILE=stress infra/observability/k6/load.js
```

### CI usage

`.github/workflows/ci-base-pipeline.yml` runs `k6-load-tests` after `functional-tests`, downloads the packaged backend jar, boots it with `--spring.profiles.active=functional`, and runs `smoke.js` + `load.js` with `K6_PROFILE=ci`. k6 `2.4.0` is installed from the pinned GitHub release archive.

> **Note:** `application-functional.yml` disables persistence auto-configuration and the Redis health indicator so the real Spring Boot application can run offline for CI/load verification. Production, QA and local profiles keep their real MySQL, MongoDB, Redis and Keycloak wiring.
