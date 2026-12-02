# Monorepo Docker Audit, Backup Restore & QA Smoke Report (OPS-12 / GPWP-104)

- **Jira Ticket:** [GPWP-104](https://sistemas-uce.atlassian.net/browse/GPWP-104) (`OPS-12`)
- **Audit Date:** 2026-12-02
- **Target Branch Audited:** `develop` (synced after PR #1–#9, #11, #12, and #23 — commit `e7f7f05`)

## 1. Monorepo Audit Findings (`Dockerfile`, `.gitignore`, `README.md`)

Executed via `node infra/ops/monorepo-audit.mjs .` (`Summary: 2/3 passed, 1 finding(s)`):

| Check ID | Scope | Status | Findings & Required Action |
| --- | --- | --- | --- |
| `AUDIT-GITIGNORE` | Root `.gitignore` | **PASS** | Root `.gitignore` is present on `develop` (merged via PR #1 / `GPWP-36`) and covers all 7 required patterns (`node_modules/`, `dist/`, `target/`, `.env`, `!.env.example`, `*.pem`, `*.key`). |
| `AUDIT-DOCKER` | `Dockerfile` & Compose | **FINDING (0 Dockerfiles)** | `0` `Dockerfile`s exist on `develop` (`GPWP-85` and `GPWP-103` in *In Progress*; `GPWP-87` in *To Do*). Both compose files are merged in `develop`: `infra/docker/docker-compose.local.yml` (PR #2 / `GPWP-27` — env-injected secrets, named volumes, healthchecks) and `infra/keycloak/docker-compose.keycloak-qa.yml` (PR #6 / `GPWP-91`). **Action:** Complete `GPWP-85`, `GPWP-87`, and `GPWP-103` and enforce non-root `USER` + `HEALTHCHECK`. |
| `AUDIT-README` | `README.md` coverage | **PASS** | `27` `README.md` files found across the monorepo (root `README.md` has 82 non-empty lines), merged via PR #1 / `GPWP-36`. |

## 2. DB Backup & Restore Verification

- **Automation Script:** `infra/ops/db-backup-restore-verify.mjs` (unit tests in `infra/ops/db-backup-restore-verify.test.mjs`, 3/3 passed)
- **Verification Command (live):** `node infra/ops/db-backup-restore-verify.mjs` (dry-run: `--dry-run`)
- **Finding & Fix During Live Test:** MySQL 8.4 denied `mysqldump` for non-root `espacio_user` without global `PROCESS` privilege (`Access denied... when trying to dump tablespaces`). Added `--no-tablespaces` to `mysqldump` in `infra/ops/db-backup-restore-verify.mjs` to preserve least-privilege DB access.
- **Live Execution Status:** **PASS (Local Docker `mysql:8.4` via `GPWP-27`)** — Executed against `espacio-mysql` (`infra/docker/docker-compose.local.yml`, database `espacio_db`, test table `qa_backup_probe`): created `/tmp/espacio_qa_backup.sql` (`2.0K`), restored cleanly, and output `[PASS] BACKUP-RESTORE-MYSQL: MySQL backup/restore verified for 'espacio_db': table count remained 1.` (`EXIT_CODE=0`). AWS QA automated backup verification remains pending `GPWP-102`.

## 3. QA Smoke Test Matrix (Web + APK + Desktop)

| Platform | Artifact / Target | Status | Blocker / Dependency |
| --- | --- | --- | --- |
| **Web (Shell + MF)** | React 19 `shell` + `@espacio/mf-catalog` (`GPWP-72`, PR #23) + Astro 5 `public-qr` (`GPWP-71`) | **PARTIAL PASS (Local)** | `pnpm install --frozen-lockfile` (87 pkgs), `pnpm typecheck` (`2/2`), `pnpm build` (`2/2`, `dist/remoteEntry.js` generated), and preview HTTP smoke (`localhost:5000` & `localhost:5001/remoteEntry.js` HTTP 200) passed. Full QA smoke pending `GPWP-71` (Astro 5) & `GPWP-102` (QA EC2 + ALB). |
| **Mobile (APK)** | Android APK build | **BLOCKED** | Pending `GPWP-101` (`[FE-14] Cross-Platform Builds APK + .exe`). |
| **Desktop (.exe)** | Windows Desktop build | **BLOCKED** | Pending `GPWP-101` (`[FE-14] Cross-Platform Builds APK + .exe`). |

## 4. SOLID Justification (PR Checklist)

- **SRP:** `monorepo-audit.mjs` separates `.gitignore`, `Dockerfile`, and `README.md` auditing into independent functions; `db-backup-restore-verify.mjs` separates command planning from execution.
- **OCP:** New `.gitignore` rules or audit checks can be appended to `REQUIRED_GITIGNORE_PATTERNS` or `runMonorepoAudit` without modifying existing validators.
- **LSP:** All audit functions return a uniform `{ id, status, detail }` contract consumed by `formatAuditReport`.
- **ISP:** `verifyMysqlBackupRestore` requires only `{ container, database, user }` and optional `dryRun`/`execFn`.
- **DIP:** `verifyMysqlBackupRestore` accepts an injectable `execFn` abstraction instead of hardcoding `child_process.execFileSync`.
