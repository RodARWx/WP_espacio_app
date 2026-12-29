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
- **Target state (Sprint 5 — Cloudflare TLS Strict + WAF):**
  - Cloudflare DNS proxies `qa.espacio.app` / `espacio.app` → **AWS S3** (static frontends) and `api.qa.espacio.app` / `api.espacio.app` → **AWS ALB** (`:443` HTTPS / Origin Certificate, SSL/TLS Full Strict).
  - `VITE_API_GATEWAY_URL` will be updated via GitHub Actions variables (`QA_API_GATEWAY_URL`, `PROD_API_GATEWAY_URL`) once Cloudflare + ACM/Origin TLS are provisioned in Sprint 5.

```text
Sprint 4 (Actual):
  User ──HTTP──▶ S3 (shell / public-qr) ──HTTP──▶ AWS ALB (:8080/:80) ──HTTP──▶ EC2 backend (:8080)

Sprint 5 (Objetivo HA + TLS):
  User ──HTTPS (TLS Strict + WAF)──▶ Cloudflare
                                        ├── Frontends ──▶ AWS S3
                                        └── API       ──▶ AWS ALB (HTTPS) ──▶ EC2 backend (:8080)
```
