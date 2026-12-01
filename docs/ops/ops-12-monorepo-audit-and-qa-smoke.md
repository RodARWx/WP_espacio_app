# Monorepo Docker Audit, Backup Restore & QA Smoke Report (OPS-12 / GPWP-104)

- **Jira Ticket:** [GPWP-104](https://sistemas-uce.atlassian.net/browse/GPWP-104) (`OPS-12`)
- **Audit Date:** 2026-12-01
- **Target Branch Audited:** `develop` (plus cross-branch scan across all 14 `origin/*` branches)

## 1. Monorepo Audit Findings (`Dockerfile`, `.gitignore`, `README.md`)

Executed via `node infra/ops/monorepo-audit.mjs .`:

| Check ID | Scope | Status | Findings & Required Action |
| --- | --- | --- | --- |
| `AUDIT-GITIGNORE` | Root `.gitignore` | **FINDING (Missing on `develop`)** | Root `.gitignore` does not exist on `develop`, `main`, or `qa` yet. Complete `.gitignore` (ignoring `node_modules/`, `dist/`, `target/`, `.env`, `*.pem`, `*.key`) exists on `feature/GPWP-36-monorepo-structure` (PR #1) and `feature/GPWP-100-storybook-and-runbook` (PR #10). **Action:** Merge PR #1 into `develop`. |
| `AUDIT-DOCKER` | `Dockerfile` & Compose | **FINDING (0 Dockerfiles)** | 0 `Dockerfile`s exist in any branch (`GPWP-85`, `GPWP-87`, and `GPWP-103` are still in *To Do*). Two `docker-compose` files exist: `infra/docker/docker-compose.local.yml` (`GPWP-27`, PR #2 — env-injected secrets, named volumes, healthchecks) and `infra/keycloak/docker-compose.keycloak-qa.yml` (`GPWP-91`, PR #6). **Action:** Complete `GPWP-85`, `GPWP-87`, and `GPWP-103` and enforce non-root `USER` + `HEALTHCHECK`. |
| `AUDIT-README` | `README.md` coverage | **FINDING (Minimal on `develop`)** | `develop` only contains a 2-line root `README.md`. 25+ module `README.md` files exist on `feature/GPWP-36-monorepo-structure` (PR #1). **Action:** Merge PR #1 into `develop`. |

## 2. DB Backup & Restore Verification

- **Automation Script:** `infra/ops/db-backup-restore-verify.mjs`
- **Verification Command (dry-run):** `node infra/ops/db-backup-restore-verify.mjs --dry-run`
- **Live Execution Status:** **PENDING (`GPWP-102` / `GPWP-27` not yet merged/running in QA)** — Docker CLI (`29.6.1`) is available, and the `mysqldump` -> `mysql` -> `SHOW TABLES` verification plan is unit-tested (`infra/ops/db-backup-restore-verify.test.mjs`, 3/3 passed). Live execution against `espacio-mysql` is scheduled as soon as `GPWP-27` and `GPWP-102` (AWS QA DB backups) are live.

## 3. QA Smoke Test Matrix (Web + APK + Desktop)

| Platform | Artifact / Target | Status | Blocker / Dependency |
| --- | --- | --- | --- |
| **Web** | React 19 Shell + Astro 5 Public QR | **BLOCKED** | Pending `GPWP-71`, `GPWP-72` (scaffold) and `GPWP-102` (QA EC2 + ALB). |
| **Mobile (APK)** | Android APK build | **BLOCKED** | Pending `GPWP-101` (`[FE-14] Cross-Platform Builds APK + .exe`). |
| **Desktop (.exe)** | Windows Desktop build | **BLOCKED** | Pending `GPWP-101` (`[FE-14] Cross-Platform Builds APK + .exe`). |

## 4. SOLID Justification (PR Checklist)

- **SRP:** `monorepo-audit.mjs` separates `.gitignore`, `Dockerfile`, and `README.md` auditing into independent functions; `db-backup-restore-verify.mjs` separates command planning from execution.
- **OCP:** New `.gitignore` rules or audit checks can be appended to `REQUIRED_GITIGNORE_PATTERNS` or `runMonorepoAudit` without modifying existing validators.
- **LSP:** All audit functions return a uniform `{ id, status, detail }` contract consumed by `formatAuditReport`.
- **ISP:** `verifyMysqlBackupRestore` requires only `{ container, database, user }` and optional `dryRun`/`execFn`.
- **DIP:** `verifyMysqlBackupRestore` accepts an injectable `execFn` abstraction instead of hardcoding `child_process.execFileSync`.
