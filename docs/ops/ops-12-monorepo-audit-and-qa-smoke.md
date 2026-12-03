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

- **Automation Script:** `infra/ops/db-backup-restore-verify.mjs` (unit tests in `infra/ops/db-backup-restore-verify.test.mjs`, 3/3 passed)
- **Verification Command (live):** `node infra/ops/db-backup-restore-verify.mjs` (dry-run: `--dry-run`)
- **Finding & Fix During Live Test:** MySQL 8.4 denied `mysqldump` for non-root `espacio_user` without global `PROCESS` privilege (`Access denied... when trying to dump tablespaces`). Added `--no-tablespaces` to `mysqldump` in `infra/ops/db-backup-restore-verify.mjs` to preserve least-privilege DB access.
- **Live Execution Status:** **PASS (Local Docker `mysql:8.4` via `GPWP-27`)** — Executed against `espacio-mysql` (`infra/docker/docker-compose.local.yml`, database `espacio_db`, test table `qa_backup_probe`): created `/tmp/espacio_qa_backup.sql` (`2.0K`), restored cleanly, and output `[PASS] BACKUP-RESTORE-MYSQL: MySQL backup/restore verified for 'espacio_db': table count remained 1.` (`EXIT_CODE=0`). AWS QA automated backup verification remains pending `GPWP-102`.

## 3. QA Smoke Test Matrix (Web + APK + Desktop)

| Platform | Artifact / Target | Status | Blocker / Dependency |
| --- | --- | --- | --- |
| **Web (Shell + MF)** | React 19 `shell` + `@espacio/mf-catalog` (`GPWP-72`, PR #23) + Astro 5 `public-qr` (`GPWP-71`) | **PARTIAL PASS (Local)** | `pnpm install --frozen-lockfile` (87 pkgs), `pnpm typecheck` (`2/2`), `pnpm build` (`2/2`, `dist/remoteEntry.js` generated), and preview HTTP smoke (`localhost:5000` & `localhost:5001/remoteEntry.js` HTTP 200) passed. Full QA smoke pending `GPWP-71` (PR #24) & `GPWP-102` (PR #32 QA EC2 + ALB). |
| **Mobile (APK)** | Android APK build | **BLOCKED** | Pending `GPWP-101` (PR #34 `[FE-14] Cross-Platform Builds APK + .exe`). |
| **Desktop (.exe)** | Windows Desktop build | **BLOCKED** | Pending `GPWP-101` (PR #34 `[FE-14] Cross-Platform Builds APK + .exe`). |

## 4. SOLID Justification (PR Checklist)

- **SRP:** `monorepo-audit.mjs` separates `.gitignore`, `Dockerfile`, and `README.md` auditing into independent functions; `db-backup-restore-verify.mjs` separates command planning from execution.
- **OCP:** New `.gitignore` rules or audit checks can be appended to `REQUIRED_GITIGNORE_PATTERNS` or `runMonorepoAudit` without modifying existing validators.
- **LSP:** All audit functions return a uniform `{ id, status, detail }` contract consumed by `formatAuditReport`.
- **ISP:** `verifyMysqlBackupRestore` requires only `{ container, database, user }` and optional `dryRun`/`execFn`.
- **DIP:** `verifyMysqlBackupRestore` accepts an injectable `execFn` abstraction instead of hardcoding `child_process.execFileSync`.
