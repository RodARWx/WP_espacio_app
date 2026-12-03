# Monorepo Docker Audit, Backup Restore & QA Smoke Report (OPS-12 / GPWP-104)

- **Jira Ticket:** [GPWP-104](https://sistemas-uce.atlassian.net/browse/GPWP-104) (`OPS-12`)
- **Audit Date:** 2026-12-03
- **Target Branch Audited:** `develop` (updated with merged PRs through `#26` + cross-branch scan of open PRs)

## 1. Monorepo Audit Findings (`Dockerfile`, `.gitignore`, `README.md`)

Executed via `node infra/ops/monorepo-audit.mjs .` (2/3 passed, 1 finding) and `node infra/security/owasp-baseline-check.mjs --mode repo --path .` (4/4 passed across 149 files):

| Check ID | Scope | Status | Findings & Required Action |
| --- | --- | --- | --- |
| `AUDIT-GITIGNORE` | Root `.gitignore` | **PASS** | Root `.gitignore` is now merged on `develop` and covers all 7 required patterns (`node_modules/`, `dist/`, `target/`, `.env`, `!.env.example`, `*.pem`, `*.key`). |
| `AUDIT-DOCKER` | `Dockerfile` & Compose | **FINDING (0 Dockerfiles on `develop`)** | 0 `Dockerfile`s are merged on `develop` yet (`GPWP-85` PR #27 and `GPWP-87` PR #28 are still open). Two `docker-compose` files are merged: `infra/docker/docker-compose.local.yml` and `infra/keycloak/docker-compose.keycloak-qa.yml`. **Action:** Merge PR #27 and PR #28, then re-run `monorepo-audit.mjs` to verify non-root `USER` and `HEALTHCHECK`. |
| `AUDIT-README` | `README.md` coverage | **PASS** | Found 31 `README.md` files across the monorepo (`apps/`, `packages/`, `infra/`, `docs/`); root `README.md` has 82 non-empty lines. |

## 2. DB Backup & Restore Verification

- **Automation Script:** `infra/ops/db-backup-restore-verify.mjs`
- **Verification Command (dry-run):** `node infra/ops/db-backup-restore-verify.mjs --dry-run`
- **Live Execution Status:** **PENDING (`GPWP-102` / `GPWP-27` not yet merged/running in QA)** — Docker CLI (`29.6.1`) is available, and the `mysqldump` -> `mysql` -> `SHOW TABLES` verification plan is unit-tested (`infra/ops/db-backup-restore-verify.test.mjs`, 3/3 passed). Live execution against `espacio-mysql` is scheduled as soon as `GPWP-27` and `GPWP-102` (AWS QA DB backups) are live.

## 3. QA Smoke Test Matrix (Web + APK + Desktop)

| Platform | Artifact / Target | Status | Blocker / Dependency |
| --- | --- | --- | --- |
| **Web** | React 19 Shell (`GPWP-72` merged) + Astro 5 Public QR (`GPWP-71`) | **BLOCKED** | Pending `GPWP-71` (PR #24) and `GPWP-102` (PR #32 QA EC2 + ALB). |
| **Mobile (APK)** | Android APK build | **BLOCKED** | Pending `GPWP-101` (PR #34 `[FE-14] Cross-Platform Builds APK + .exe`). |
| **Desktop (.exe)** | Windows Desktop build | **BLOCKED** | Pending `GPWP-101` (PR #34 `[FE-14] Cross-Platform Builds APK + .exe`). |

## 4. SOLID Justification (PR Checklist)

- **SRP:** `monorepo-audit.mjs` separates `.gitignore`, `Dockerfile`, and `README.md` auditing into independent functions; `db-backup-restore-verify.mjs` separates command planning from execution.
- **OCP:** New `.gitignore` rules or audit checks can be appended to `REQUIRED_GITIGNORE_PATTERNS` or `runMonorepoAudit` without modifying existing validators.
- **LSP:** All audit functions return a uniform `{ id, status, detail }` contract consumed by `formatAuditReport`.
- **ISP:** `verifyMysqlBackupRestore` requires only `{ container, database, user }` and optional `dryRun`/`execFn`.
- **DIP:** `verifyMysqlBackupRestore` accepts an injectable `execFn` abstraction instead of hardcoding `child_process.execFileSync`.
