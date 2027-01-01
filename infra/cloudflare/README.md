# Cloudflare Edge DNS, TLS & WAF

- **Owner Role:** DevOps / SRE
- **Tech Stack:** Cloudflare DNS, SSL/TLS Full (Strict), Managed WAF, Rate Limiting
- **Workspace Dependencies:** None
- **Related Jira Tickets:** `GPWP-38, GPWP-42, GPWP-57`

## Responsibility
Edge security definitions protecting QA (`qa.espacio.app`) and PROD (`espacio.app`, `api.espacio.app`) against DDoS, OWASP injections, bot traffic, and origin IP exposure.

## Sprint 4 vs. Sprint 5 Network Reality (`GPWP-173` / `S4-OPS-04`)
- **Current state (Sprint 4 — HTTP Direct):**
  - Static frontends (`shell`, `public-qr`) are served from **AWS S3** and built with `VITE_API_GATEWAY_URL` pointing directly to the **AWS ALB** over HTTP (`http://espacio-alb-qa-1139937850.us-east-1.elb.amazonaws.com:8080` in QA, `http://espacio-alb-595386178.us-east-1.elb.amazonaws.com` `:80` in PROD).
  - EC2 runs `backend:8080`, `shell:80`, and `public-qr:8083` without public TLS termination on the origin.
- **Target state (Sprint 5 — Cloudflare TLS Strict + WAF, GPWP-184):**
  - Cloudflare DNS proxies `qa.espacio.app` / `espacio.app` → **AWS S3** (static frontends), `api.qa.espacio.app` / `api.espacio.app` → **AWS ALB** (`:443` HTTPS / Origin Certificate, SSL/TLS Full Strict), and `auth-qa.espacio.app` / `auth.espacio.app` → EC2 Keycloak origin (`:8443`, HTTPS at Cloudflare edge).
  - `VITE_API_GATEWAY_URL` and `VITE_KEYCLOAK_URL/REALM/CLIENT_ID` are wired in `cd-qa-deploy.yml` and `cd-prod-deploy.yml` via GitHub Actions vars/secrets (`QA/PROD_API_GATEWAY_URL`, `QA/PROD_KEYCLOAK_*`). Set them to the real HTTPS origins once Cloudflare + origin TLS are provisioned to prevent Mixed Content/CORS.

```text
Sprint 4 (Actual, HTTP origin):
  User ──HTTP──▶ S3 (shell / public-qr) ──HTTP──▶ AWS ALB (:8080/:80) ──HTTP──▶ EC2 backend (:8080)
                                                  (Keycloak on EC2 :8443, direct HTTP — GPWP-184 compose)

Sprint 5 (Objetivo HA + TLS, GPWP-184):
  User ──HTTPS (TLS Strict + WAF)──▶ Cloudflare
                                        ├── qa.espacio.app / espacio.app           ──▶ AWS S3 (shell/public-qr)
                                        ├── api.qa.espacio.app / api.espacio.app   ──▶ AWS ALB (HTTPS) ──▶ EC2 backend (:8080)
                                        └── auth-qa.espacio.app / auth.espacio.app ──▶ EC2/ALB Keycloak (:8443, HTTPS edge)
```

> **GPWP-184 (repo-side, this ticket):** QA/PROD compose now include a `keycloak` service in production mode (`start --import-realm`) with dedicated PostgreSQL persistence and separate realms/clients (`espacio-qa` / `espacio-web-qa` for QA, `espacio` / `espacio-web` for PROD); `backend` depends on it and CD workflows pass `VITE_KEYCLOAK_*` at build time. Cloudflare DNS/SSL/WAF records, origin certificates, and real AWS/Cloudflare secrets/vars are **external infra steps** (require authorized Cloudflare/AWS access) — not executed here and no secrets committed.
