# GitHub Actions CI/CD Workflows

[![Base CI Pipeline](https://github.com/RodARWx/WP_espacio_app/actions/workflows/ci-base-pipeline.yml/badge.svg?branch=develop)](https://github.com/RodARWx/WP_espacio_app/actions/workflows/ci-base-pipeline.yml)

- **Owner Role:** DevOps / SRE
- **Tech Stack:** GitHub Actions + Turborepo + Maven + Docker + k6
- **Workspace Dependencies:** `apps/*, packages/*, infra/*`
- **Related Jira Tickets:** `GPWP-26, GPWP-60, GPWP-90`

## Responsibility
Automated CI/CD pipelines running on pull requests to `develop`, `qa`, and `main`:
- `ci-base-pipeline.yml`: Runs `lint`, `build`, `unit-tests`, `solid-checklist-gate` (SRP/OCP/LSP/ISP/DIP), and `docker-build-verify` (with no PROD push).
- `owasp-qa-gate.yml`: Static OWASP baseline scan and security guard tests.
- `sentry-qa-smoke.yml`: Sentry QA wiring smoke verification.
