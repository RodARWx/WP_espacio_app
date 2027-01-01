# Sentry.io QA Observability & DSN Wiring Contract (DEVOPS-24 / GPWP-93)

- **Jira Ticket:** [GPWP-93](https://sistemas-uce.atlassian.net/browse/GPWP-93) (`DEVOPS-24`)
- **Requirement:** Req #16 — Sentry.io QA Project & DSN Wiring Contract
- **Environment:** QA (`environment = "qa"`, `tracesSampleRate = 1.0`)

## 1. GitHub Actions Secrets Contract

All Sentry credentials are injected strictly via GitHub Actions Secrets (`RodARWx/WP_espacio_app` -> *Settings -> Secrets and variables -> Actions*) and runtime environment variables. Never commit a real DSN or auth token to Git.

| Secret / Variable Name | Scope | Purpose |
| --- | --- | --- |
| `SENTRY_DSN` | GitHub Actions Secret (QA) | Backend (`backend-api`, `api-gateway`) & smoke test DSN (`https://<key>@<host>/<project-id>`) |
| `VITE_SENTRY_DSN` | GitHub Actions / Build Env (QA) | Public browser DSN injected at frontend Vite build time |
| `SENTRY_ENVIRONMENT` | Env Var | Set to `qa` in QA (`tracesSampleRate=1.0`), `prod` in PROD (`tracesSampleRate=0.2`) |
| `SENTRY_AUTH_TOKEN` | GitHub Actions Secret (Optional CI) | Source maps upload during Vite/React QA builds |

## 2. Backend SDK Wiring (Java 21 / Spring Boot 3)

Dependency: `io.sentry:sentry-spring-boot-starter-jakarta` (aligned with Confluence `07. DevOps, CI/CD, Docker & Cloud Infrastructure` §10).

```yaml
# application-qa.yml
sentry:
  dsn: ${SENTRY_DSN}
  environment: ${SENTRY_ENVIRONMENT:qa}
  traces-sample-rate: 1.0
  send-default-pii: false
  exception-resolver-order: -2147483647
```

Environment variable injection in QA container/ECS task definition:
- `SENTRY_DSN=${{ secrets.SENTRY_DSN }}`
- `SENTRY_ENVIRONMENT=qa`
- `SENTRY_TRACES_SAMPLE_RATE=1.0`

## 3. Frontend SDK Wiring (React 19 + Vite MFE Shell / Astro)

Dependency: `@sentry/react` (plus `@sentry/vite-plugin` in CI for source maps).

```ts
import * as Sentry from "@sentry/react";

export function initEspacioSentry(env = import.meta.env) {
  if (!env.VITE_SENTRY_DSN) return;

  const isQa = (env.VITE_APP_ENV ?? "qa") === "qa";
  Sentry.init({
    dsn: env.VITE_SENTRY_DSN,
    environment: isQa ? "qa" : "prod",
    integrations: [Sentry.browserTracingIntegration()],
    tracesSampleRate: isQa ? 1.0 : 0.2,
    sendDefaultPii: false,
  });
}
```

## 4. Verification & Test Error Event

```bash
# 1. Verify DSN parser and QA/PROD contract rules (offline self-test)
node infra/observability/sentry-wiring.mjs --verify-contract

# 2. Dispatch a live test error event to the QA Sentry dashboard
SENTRY_DSN="https://<public-key>@<ingest-host>/<project-id>" \
  node infra/observability/sentry-wiring.mjs --send-test
```

## 4.1 Implemented Runtime Wiring (`GPWP-185`)

- **Backend:** `apps/backend/infrastructure/pom.xml` includes `io.sentry:sentry-spring-boot-starter-jakarta`; `application-qa.yml` and `application-prod.yml` configure `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, `SENTRY_RELEASE`, `SENTRY_TRACES_SAMPLE_RATE` (QA `1.0`, PROD `0.2`), `send-default-pii: false`, and uncaught exception handling. `infra/aws/docker-compose.{qa,prod}.yml` inject these env vars into both `backend-1` and `backend-2` replicas.
- **Frontend:** `apps/shell/src/observability/sentry.ts` builds config from `VITE_SENTRY_DSN`, `VITE_APP_ENV`, `VITE_SENTRY_RELEASE`; `bootstrap.tsx` initializes it and `RemoteErrorBoundary` captures remote errors with `remote` tag + component stack. `cd-qa-deploy.yml` / `cd-prod-deploy.yml` inject the build-time env (secrets/vars, never committed). On `@sentry/react` v11, `sendDefaultPii: false` is enforced through `dataCollection` flags (`userInfo`, `cookies`, `urlQueryParams`, `httpHeaders`, `httpBodies`, and `stackFrameVariables` disabled).
- **Tests:** `apps/shell/tests/sentryWiring.test.ts` and `infra/ops/ha-config.test.mjs` verify no-DSN safety, sample rates, PII disabled, and wiring.
- **Pending external:** real `SENTRY_DSN` / `VITE_SENTRY_DSN` secrets and live dashboard verification.

## 5. SOLID Justification (PR Checklist)

- **SRP:** `sentry-wiring.mjs` separates DSN parsing (`parseSentryDsn`), environment config building (`buildSentryConfig`), envelope formatting (`buildErrorEnvelope`), and HTTP dispatch (`sendTestErrorEvent`).
- **OCP:** Environment sample-rate policies live in `ENV_SAMPLE_RATES`, allowing new environments (`staging`, `local`) without changing `buildSentryConfig`.
- **LSP:** Both `backend` and `frontend` config builders accept the same `{ dsn, environment }` descriptor and return a uniform validated config contract.
- **ISP:** CLI flags (`--verify-contract`, `--send-test`) only require `SENTRY_DSN` when actually dispatching a live event.
- **DIP:** `sendTestErrorEvent` depends on an injected `fetchFn` abstraction rather than a hardcoded transport.
