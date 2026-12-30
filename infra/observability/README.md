# Observability, Alerting & Load Testing (ODD)

- **Owner Role:** DevOps / SRE & Backend
- **Tech Stack:** Sentry.io, Site24x7, k6 / JMeter
- **Workspace Dependencies:** `apps/*`
- **Related Jira Tickets:** `GPWP-38, GPWP-41, GPWP-47, GPWP-48, GPWP-61`

## Responsibility
ODD instrumentation standards: Sentry.io QA/PROD release rules, Site24x7 synthetic uptime monitors & alert thresholds, and k6 load-testing scripts for CI/CD gates.

## Active Wiring (`GPWP-185` / `GPWP-93`)

- **Sentry contract & smoke:** `sentry-wiring.mjs` (`--verify-contract`, `--send-test`) — see [`docs/observability/sentry-qa-wiring-contract.md`](../../docs/observability/sentry-qa-wiring-contract.md).
- **Backend Sentry:** `apps/backend/infrastructure/pom.xml` + `application-qa.yml` / `application-prod.yml` (`send-default-pii: false`, QA rate `1.0`, PROD rate `0.2`).
- **Frontend Sentry:** `apps/shell/src/observability/sentry.ts`, initialized from `bootstrap.tsx`, applied in `RemoteErrorBoundary`, configured through `VITE_SENTRY_DSN` / `VITE_APP_ENV` / `VITE_SENTRY_RELEASE`.
- **Site24x7 monitors:** `site24x7-monitors.json` + `site24x7-wiring.mjs` — see [`docs/observability/site24x7-monitoring.md`](../../docs/observability/site24x7-monitoring.md).
- **Tests:** `node --test infra/observability/*.test.mjs` (run in `ci-base-pipeline.yml`).
