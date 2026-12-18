# OWASP Top 10:2021 QA Baseline Checks (DEVOPS-22 / GPWP-89)

- **Jira Ticket:** [GPWP-89](https://sistemas-uce.atlassian.net/browse/GPWP-89) (`DEVOPS-22`)
- **Requirement:** Req #26 — OWASP Top 10 Baseline Checks for QA Services
- **Traceability Parent:** [GPWP-95](https://sistemas-uce.atlassian.net/browse/GPWP-95) (`BA-10`)
- **Target Environment:** QA (`sistemas-uce` / `WP_espacio_app`)

## 1. Baseline Checklist (Mandatory Categories)

| ID | Category (OWASP Top 10:2021) | Concrete Validation Rule | Automated / Manual Evidence |
| --- | --- | --- | --- |
| **OWASP-QA-01** | **Injection** (A03:2021) | All SQL/Mongo/Redis queries must use parameterized bindings (JPA/Hibernate named params, Mongo typed filters) and strict DTO/Zod input validation; reject raw string concatenation in queries and shell calls. | CI static check (`infra/security/owasp-baseline-check.mjs`) + SAST/PR review + `GPWP-78` |
| **OWASP-QA-02** | **Broken Authentication** (A07:2021) | All protected QA endpoints require valid OIDC JWTs from Keycloak `espacio-qa` (`PKCE` for public clients); expired/tampered/missing tokens must return `401 Unauthorized`, and unauthorized roles must return `403 Forbidden`. | `GPWP-91` (`DEVOPS-21`) Keycloak RBAC token & denial report |
| **OWASP-QA-03** | **Sensitive Data Exposure / Cryptographic Failures** (A02:2021) | TLS 1.2+/1.3 enforced on QA ALB/Cloudflare; zero secrets, DSNs, or Stripe keys committed in Git; Stripe webhooks verified via HMAC-SHA256 raw body; PII/tokens masked in Sentry/logs. | `infra/security/owasp-baseline-check.mjs --mode repo` + GitHub Actions Secrets (`GPWP-93`) |
| **OWASP-QA-04** | **SSRF** (A10:2021) | Outbound server-side HTTP calls (webhooks, media/CMS fetch, AI RAG connectors) must validate URLs against an explicit host/scheme allowlist (`https://` only) and block RFC1918/loopback/link-local metadata IPs (`169.254.169.254`). | `infra/security/owasp-baseline-check.mjs` + Jira subtask linked to `GPWP-95` |
| **OWASP-QA-05** | **Security Misconfiguration** (A05:2021) | QA HTTP responses must include `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` (or CSP `frame-ancestors`), and strict non-wildcard `Access-Control-Allow-Origin`; debug/stack-trace endpoints disabled in QA. | `infra/security/owasp-baseline-check.mjs --mode http --url <QA_URL>` + `GPWP-92` |

## 2. Running the Baseline Check

```bash
# Repository static baseline check (secrets, wildcard CORS, unsafe patterns)
node infra/security/owasp-baseline-check.mjs --mode repo --path .

# Live QA HTTP security headers check (once QA ALB / API Gateway is live)
node infra/security/owasp-baseline-check.mjs --mode http --url https://qa.espacio.example.com/health
```

## 3. SOLID Justification (PR Checklist)

- **SRP:** `owasp-baseline-check.mjs` separates rule definitions, repository scanning, HTTP header probing, and report formatting into dedicated functions.
- **OCP:** New OWASP rules are added by appending descriptors to `REPO_RULES` or `REQUIRED_HEADERS` without modifying the runner loop.
- **LSP:** Both `runRepoChecks` and `runHttpChecks` return a uniform `{ id, category, status, detail }` finding contract consumed identically by `formatReport`.
- **ISP:** CLI options (`--mode`, `--path`, `--url`) only require the inputs relevant to the selected check mode.
- **DIP:** The runner depends on the injected `fetchFn` / filesystem reader abstraction rather than hardcoded transport implementations.
