# GitHub Actions CI/CD Workflows

[![Base CI Pipeline](https://github.com/RodARWx/WP_espacio_app/actions/workflows/ci-base-pipeline.yml/badge.svg?branch=develop)](https://github.com/RodARWx/WP_espacio_app/actions/workflows/ci-base-pipeline.yml)

- **Owner Role:** DevOps / SRE
- **Tech Stack:** GitHub Actions + Turborepo + Maven + Docker + AWS (S3 & EC2)
- **Workspace Dependencies:** `apps/*, packages/*, infra/*`
- **Related Jira Tickets:** `GPWP-26, GPWP-60, GPWP-90, GPWP-105`

## Responsibility
Automated CI/CD pipelines across `develop`, `qa`, and `main`:
- `ci-base-pipeline.yml`: Runs selective Turborepo `lint`, `build`, and `test` on PRs (`--filter=...[origin/<base_ref>]`) with `.turbo` caching, `infra/ops/monorepo-audit.mjs` (including `AUDIT-SECRETS`), `infra/n8n/verify-n8n-workflows.mjs` (GPWP-187 n8n webhook workflow contract for QA/PROD fixtures), `unit-tests`, `solid-checklist-gate` (SRP/OCP/LSP/ISP/DIP), and `docker-build-verify` (with no PROD push).
- `owasp-qa-gate.yml`: Static OWASP baseline scan and security guard tests.
- `sentry-qa-smoke.yml`: Sentry QA wiring smoke verification.
- `cd-qa-deploy.yml`: Triggered on push to `qa` (or manual dispatch). Builds/pushes QA Docker images (`espacioapp-qa-{backend,shell,public-qr}`) to DockerHub, syncs static `dist/` frontends (`shell`, `@espacio/public-qr`) to QA S3 buckets, and redeploys `infra/aws/docker-compose.qa.yml` on QA EC2 with health check verification.
- `cd-prod-deploy.yml`: Triggered on push to `main` (or manual dispatch). Builds/pushes PROD Docker images (`espacioapp-prod-{backend,shell,public-qr}`) to DockerHub, syncs static `dist/` frontends to PROD S3 buckets, and redeploys `infra/aws/docker-compose.prod.yml` on PROD EC2 with health check verification.

## Required GitHub Secrets & Environments

Configure GitHub Environments **`qa`** and **`prod`** along with the following secrets:

| Secret | Scope | Purpose |
|---|---|---|
| `DOCKERHUB_USERNAME` | Repo / Env | DockerHub account/namespace for QA & PROD image repositories |
| `DOCKERHUB_TOKEN` | Repo / Env | DockerHub Personal Access Token for `docker/login-action` |
| `TURBO_TOKEN` | Repo *(optional)* | Turborepo Remote Cache token |
| `TURBO_TEAM` | Repo *(optional)* | Turborepo Remote Cache team slug |
| `AWS_ACCESS_KEY_ID` | Repo / Env | IAM access key for S3 frontend sync |
| `AWS_SECRET_ACCESS_KEY` | Repo / Env | IAM secret key for S3 frontend sync |
| `AWS_SESSION_TOKEN` | Repo / Env | Temporary AWS session token for S3 frontend sync *(must be renewed whenever the AWS Academy session expires)* |
| `AWS_REGION` | Repo / Env | AWS region (e.g., `us-east-1`) |
| `QA_S3_SHELL_BUCKET` | `qa` env | S3 bucket name for QA React shell (`apps/shell/dist`) |
| `QA_S3_PUBLIC_QR_BUCKET` | `qa` env | S3 bucket name for QA Astro public-qr (`apps/public-qr/dist`) |
| `QA_EC2_HOST` | `qa` env | Public IP/DNS of QA EC2 instance |
| `QA_EC2_USER` | `qa` env | SSH user for QA EC2 instance (e.g., `ubuntu` or `ec2-user`) |
| `QA_EC2_SSH_KEY` | `qa` env | Private SSH key for QA EC2 deployment |
| `PROD_S3_SHELL_BUCKET` | `prod` env | S3 bucket name for PROD React shell (`apps/shell/dist`) |
| `PROD_S3_PUBLIC_QR_BUCKET` | `prod` env | S3 bucket name for PROD Astro public-qr (`apps/public-qr/dist`) |
| `PROD_EC2_HOST` | `prod` env | Public IP/DNS of PROD EC2 instance |
| `PROD_EC2_USER` | `prod` env | SSH user for PROD EC2 instance |
| `PROD_EC2_SSH_KEY` | `prod` env | Private SSH key for PROD EC2 deployment |
| `QA_API_GATEWAY_URL` | Repo / `qa` var *(optional)* | Override `VITE_API_GATEWAY_URL` for QA S3 build (defaults to `http://espacio-alb-qa-1139937850.us-east-1.elb.amazonaws.com:8080`) |
| `PROD_API_GATEWAY_URL` | Repo / `prod` var *(optional)* | Override `VITE_API_GATEWAY_URL` for PROD S3 build (defaults to `http://espacio-alb-595386178.us-east-1.elb.amazonaws.com`) |
| `QA_KEYCLOAK_URL` / `QA_KEYCLOAK_REALM` / `QA_KEYCLOAK_CLIENT_ID` | Repo / `qa` var or secret *(optional)* | Overrides `VITE_KEYCLOAK_*` for QA S3 build (defaults: `https://auth-qa.espacio.app`, `espacio-qa`, `espacio-web-qa`) |
| `PROD_KEYCLOAK_URL` / `PROD_KEYCLOAK_REALM` / `PROD_KEYCLOAK_CLIENT_ID` | Repo / `prod` var or secret *(optional)* | Overrides `VITE_KEYCLOAK_*` for PROD S3 build (defaults: `https://auth.espacio.app`, `espacio`, `espacio-web`) |
| `SENTRY_DSN` | `qa` / `prod` env secret | Backend Sentry DSN injected into both HA replicas and used by the Sentry smoke workflow |
| `VITE_SENTRY_DSN` | `qa` / `prod` env secret | Frontend Sentry DSN injected at Vite build time for the shell |
| `SITE24X7_*` | External Site24x7 console | Site24x7 monitor activation credentials/profiles (not stored in repository) |

## Observability & HA (`GPWP-185`)
- CD workflows pass `VITE_APP_ENV`/`VITE_SENTRY_DSN`/`VITE_SENTRY_RELEASE` to frontend builds and verify both HA backend replicas respond through `backend-lb` (`X-Upstream-Server`).
- `sentry-qa-smoke.yml` runs both the Sentry wiring contract and the Site24x7 monitor catalog check; `ci-base-pipeline.yml` runs `infra/observability/*.test.mjs` and `infra/ops/ha-config.test.mjs`.
