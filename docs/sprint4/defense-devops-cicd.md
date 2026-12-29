# CI/CD and Infrastructure Defense Guide (`GPWP-176` / `S4-OPS-07`)

- **Jira Ticket:** `GPWP-176` (`[S4-OPS-07] CI/CD and Infrastructure Defense Guide`)
- **Owner:** Rodrigo Sango (`@RodARWx`, DevOps / SRE)
- **Cross-References:** `docs/sprint4/environments-and-ports.md` (`GPWP-170`), `infra/aws/qa-alb-topology.md` (`GPWP-92`, `GPWP-171`), `infra/cloudflare/README.md` (`GPWP-173`), and `.github/workflows/README.md`.

---

## 1. GitFlow and Branch Governance

```text
feature/* | fix/* | ops/*  ──(PR + 5 CI gates + Review)──►  develop
                                                                │
                                                      (PR / merge to qa)
                                                                ▼
                                                               qa  ──► cd-qa-deploy.yml (S3 QA + EC2 QA)
                                                                │
                                                  (PR approved by @JuanGuevara90)
                                                                ▼
                                                              main ──► cd-prod-deploy.yml (S3 PROD + EC2 PROD)
```

* **Branch protection (`protect-main-qa-develop`):** Direct pushes to `develop`, `qa`, and `main` are blocked.
* **Production (`main`) governance:** Every PR targeting `main` (`qa` → `main`) must be approved and merged exclusively by `@JuanGuevara90`.

---

## 2. GitHub Actions Pipeline (Step by Step)

### 2.1 Continuous Integration on Pull Requests (`ci-base-pipeline.yml` + `owasp-qa-gate.yml`)
Every PR targeting `develop`, `qa`, or `main` runs **5 mandatory gates**:
1. **Lint & Build (`Turborepo + pnpm`):** Selective lint/build (`--filter=...[origin/<base_ref>]`) with `.turbo` cache + `node infra/ops/monorepo-audit.mjs .` (`AUDIT-GITIGNORE`, `AUDIT-DOCKER`, `AUDIT-README`, `AUDIT-SECRETS`).
2. **SOLID Checklist Verification Gate:** Enforces that the PR description includes all 5 SOLID principles (`SRP`, `OCP`, `LSP`, `ISP`, `DIP`) checked.
3. **Unit Tests (Frontend, Security & Backend):** Runs Vitest for frontends, `node --test infra/ops/*.test.mjs infra/security/*.test.mjs`, and `mvn test` across the Java 21 reactor.
4. **Docker Build Verification (No PROD Push):** Verifies multi-stage Docker image builds (`backend`, `shell`, `public-qr`) without pushing to any registry.
5. **OWASP Repo Scan & Security Guard Tests (`owasp-qa-gate.yml`):** Static secret scanning, SSRF allowlist verification, and OWASP Top 10 checks.

### 2.2 Continuous Deployment (`cd-qa-deploy.yml` / `cd-prod-deploy.yml`)
Triggered on `push` to `qa` (or `main`):
1. **DockerHub:** Builds and pushes `espacioapp-{qa|prod}-{backend,shell,public-qr}` images.
2. **AWS S3 (Static Frontends):** Builds `apps/shell` (injecting `VITE_API_GATEWAY_URL`, `VITE_KEYCLOAK_*`, and `VITE_MF_CATALOG_URL=/mf-catalog/remoteEntry.js`) and `apps/public-qr` (Astro `output: static`), then syncs `dist/` to `*_S3_SHELL_BUCKET` and `*_S3_PUBLIC_QR_BUCKET`.
3. **AWS EC2 (Docker Compose + Healthcheck):** Updates `infra/aws/docker-compose.{qa|prod}.yml` over SSH (`QA_EC2_HOST` / `PROD_EC2_HOST`), restarts the stack, and verifies `/actuator/health` (`200 UP`).

---

## 3. Deployment Architecture & Real Ports (Sprint 4)

```text
User
  ├── Static Frontends -> AWS S3 (shell + public-qr)
  │     └── API calls (HTTP via VITE_API_GATEWAY_URL)
  │           └── AWS ALB
  │                 ├── QA:   espacio-alb-qa-1139937850.us-east-1.elb.amazonaws.com (:80 / :8080)  ──► Target Group (HTTP:8080, /actuator/health)
  │                 └── PROD: espacio-alb-595386178.us-east-1.elb.amazonaws.com (:80)              ──► EC2 Backend (:8080)
  └── EC2 (docker-compose.{qa|prod}.yml)
        ├── espacio-{env}-backend    (:8080 host)
        ├── espacio-{env}-shell      (:80 host -> :8080 container)
        ├── espacio-{env}-public-qr  (:8083 host -> :8080 container)
        ├── espacio-{env}-mysql      (:3306 internal Docker network only)
        ├── espacio-{env}-mongodb    (:27017 internal Docker network only)
        └── espacio-{env}-redis      (:6379 internal Docker network only)
```

* **Key Sprint 4 decisions:**
  * `api-gateway` is deferred; the ALB routes directly to `backend:8080` (`GPWP-171`).
  * `keycloak` runs as a dedicated service (`docker-compose.keycloak-qa.yml`, `:8443`), and `backend` validates JWTs via `KEYCLOAK_JWKS_URI` injected through `.env`.
  * `qdrant` and `SENTRY_DSN` were removed from QA/PROD compose files to save EC2 RAM (`GPWP-172`).
  * Cloudflare Edge with TLS Strict (`qa.espacio.app` / `espacio.app`) is scheduled for Sprint 5 (`GPWP-173`).

---

## 4. Live Troubleshooting Reference

| Symptom / Failure | Live Check / Resolution |
|---|---|
| **Backend / ALB returns `502` or `503`** | On EC2: `docker ps`, `docker logs --tail 100 espacio-qa-backend`, and `curl -i http://127.0.0.1:8080/actuator/health` (must return `200 UP` with MySQL, MongoDB, and Redis connected). |
| **S3 deploy step fails in GitHub Actions** | Check if the AWS Academy `AWS_SESSION_TOKEN` expired in repository/environment Secrets and rotate it alongside `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`. |
| **`401` / invalid JWT errors on backend** | Verify `KEYCLOAK_JWKS_URI` in EC2 `.env` and confirm `espacio-qa` certs endpoint (`http://...:8443/realms/espacio-qa/protocol/openid-connect/certs`) is reachable from `backend`. |
| **Transient CI failure in `Docker Build Verification`** | If Maven Central returns `429 Too Many Requests`, re-run the failed job (`gh run rerun <run_id> --failed`). |
| **High RAM usage on EC2** | Run `docker stats --no-stream` and verify `qdrant` and `keycloak` are not running inside the QA/PROD compose stack. |
