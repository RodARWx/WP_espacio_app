# Live Release Runbook: `qa` to `main` & Presentation Hotfix Protocol (`GPWP-103`)

> **Scope & Status:** This runbook defines the production release protocol from `qa` to `main` and the emergency hotfix procedure for live presentations in `WP_espacio_app`.  
> **Dependency Notice:** Backend production `Dockerfile` verification for `GPWP-103` is awaiting completion of `GPWP-87` (assigned to Sebastian).

---

## 1. Live Merge Protocol (`qa` -> `main`)

### 1.1 Pre-Checks
Before opening or merging the release PR from `qa` into `main`:
1. Confirm `qa` is synced with all approved Sprint `develop` changes and has no unresolved merge conflicts.
2. Verify all Sprint Jira tickets targeted for the release are in `Finalizada` (or explicitly documented as deferred).
3. Confirm environment secrets and external dependencies are healthy in QA/Production:
   - Keycloak OIDC realm (`espacio-realm`) JWKS and PKCE redirect URIs.
   - MySQL 8.4 (Flyway `V*` migrations verified), MongoDB 7 (`2dsphere` + TTL indexes), Redis 7 (`SET NX EX 600` lock), and Qdrant.
   - Stripe webhook signing secret (`Stripe-Signature`) and Sentry (`SENTRY_DSN`, `environment=prod`, `send-default-pii=false`).
   - n8n notification workflow (`GPWP-187`): `N8N_ENCRYPTION_KEY`, `N8N_WEBHOOK_SHARED_SECRET`, and `N8N_NOTIFICATION_FROM_EMAIL` present in `/opt/espacio/.env` if the optional `n8n` compose profile is enabled, with the workflow imported and activated in n8n (see `infra/n8n/README.md`).
4. Verify no unapproved `Dockerfile` or infrastructure changes are included outside the reviewed scope.

### 1.2 Dual PR Gate
1. Open a release Pull Request targeting `main` from `qa` (`base: main <- compare: qa`).
2. Populate the PR description using `.github/PULL_REQUEST_TEMPLATE.md`, including:
   - The mandatory 5-line SOLID checklist (`SRP`, `OCP`, `LSP`, `ISP`, `DIP`) with concrete justifications.
   - Links to all included Jira tickets and verification evidence.
3. Enforce the **Dual PR Gate**:
   - **Gate 1 (Peer/Code Review):** At least one independent reviewer (or `@verifier` / CODEOWNERS) approves the diff with zero unresolved review threads.
   - **Gate 2 (Automated CI Gate):** All required GitHub Actions workflows and branch protection status checks pass cleanly.

### 1.3 CI & Smoke Checks
1. Confirm automated CI gates pass on the `qa -> main` PR:
   - `ci-base-pipeline.yml` (Unit, Functional, E2E Playwright, k6 smoke/load, SOLID gate, Docker build verification)
   - `owasp-qa-gate.yml` (OWASP / SSRF allowlist & security checks)
   - `sentry-qa-smoke.yml` (Sentry wiring & health smoke check)
   - Backend Maven tests (`mvn -B test`, including ArchUnit hexagonal boundary tests and Redis concurrency tests)
   - OpenAPI contract validation (`npx --yes @apidevtools/swagger-cli validate packages/contracts/openapi/espacio-openapi-v2.yaml`)
   - Note: the `main` push CD workflow (`cd-prod-deploy.yml`) re-runs the reusable CI gate, pins `PROD_IMAGE_TAG=prod-<sha>`, verifies EC2 `/actuator/health` + `:80/healthz` + `:8083/healthz`, and checks the PROD ALB `/actuator/health` + public catalog. Full details: [`ci-cd-testing-pipeline.md`](./ci-cd-testing-pipeline.md).
2. Merge the PR into `main` using a merge commit (preserving release history).
3. Immediately run post-merge production smoke checks:
   - `GET /actuator/health` (gateway + core services return `200 UP`)
   - `GET /api/v1/properties` (public catalog returns `200 OK`)
   - `GET /v3/api-docs` / `/swagger-ui.html` reachable as configured.

### 1.4 Release Tagging
After post-merge smoke checks pass on `main`:
```bash
git checkout main
git pull origin main
git tag -a v2.0.0 -m "Release v2.0.0: ESPACIO Sprint 2 (qa -> main)"
git push origin v2.0.0
```
Record the release tag, commit SHA, and smoke-check output on the release Jira ticket / Confluence release log.

### 1.5 Rollback Procedure
If a critical regression is detected during or immediately after the `qa -> main` merge:
1. **Immediate Revert on `main` (preferred over force-push):**
   ```bash
   git checkout main
   git pull origin main
   git revert -m 1 <merge-commit-sha>
   git push origin main
   ```
   *(If `main` branch protection requires a PR, open an express revert PR and fast-track with Dual PR Gate reviewers.)*
2. **Tag & Artifact Rollback:** Re-deploy the previous known-good release tag (e.g., `v1.x.x`) in the deployment pipeline.
3. **Database Safety:** Never run destructive `DROP` statements during a live rollback; if a Flyway migration must be reversed, apply the tested `U*` undo script or forward-fix migration.
4. **Incident Note:** Log the rollback commit SHA, Sentry trace/correlation IDs, and root cause before re-attempting release.

---

## 2. Fast Hotfix Procedure During Live Presentation (`hotfix/*`)

Use this procedure **only** for blocking defects discovered during a live demo/presentation.

### 2.1 Branch Creation
Create a focused hotfix branch directly from `main`:
```bash
git fetch origin --prune
git checkout -b hotfix/<ticket-key>-<short-desc> origin/main
```

### 2.2 Minimal Checks
Keep the patch minimal and isolated to the failing behavior:
1. Reproduce the failure locally or against QA logs (`correlationId` in Sentry / ODD JSON logs).
2. Implement the smallest safe fix (no unrelated refactors).
3. Run the targeted verification suite for the touched module:
   - Backend Java: `mvn -B test -Dtest=<AffectedTest>` (or full `mvn -B test` if fast).
   - Contracts/Docs: `npx --yes @apidevtools/swagger-cli validate packages/contracts/openapi/espacio-openapi-v2.yaml` (if contracts changed).
   - Security/Config: confirm no secrets, wildcard CORS, or unencrypted PII were introduced.

### 2.3 Express PR to `main`
1. Push `hotfix/<ticket-key>-<short-desc>` and open an express PR targeting `main`.
2. Include the 5-line SOLID checklist, Jira link, and exact minimal test output in the PR body.
3. Obtain fast-track Dual PR Gate approval (1 designated live-release reviewer + required CI checks) and merge to `main`.
4. Tag the patched release (e.g., `v2.0.1`) and verify `/actuator/health` and the previously failing presentation flow.

### 2.4 Mandatory Back-Merge to `qa` and `develop`
Immediately after the hotfix is merged to `main`, back-merge `main` into `qa` and `develop` so the fix is not lost in subsequent deployments:
```bash
# Back-merge main -> qa
git checkout qa
git pull origin qa
git merge --no-ff origin/main -m "chore: back-merge hotfix from main into qa"
git push origin qa

# Back-merge main -> develop
git checkout develop
git pull origin develop
git merge --no-ff origin/main -m "chore: back-merge hotfix from main into develop"
git push origin develop
```
*(If `qa` or `develop` are protected, open back-merge PRs `main -> qa` and `main -> develop` immediately.)*
